import { IDCardData } from './types';

export class IDCardGenerator {
  private templateDark: ImageBitmap | null = null;
  private templateLight: ImageBitmap | null = null;
  private static readonly DARK_TEMPLATE_PATH = '/um_id_template.png';
  private static readonly LIGHT_TEMPLATE_PATH = '/um_id_template_2.png';

  constructor() {}

  async loadTemplates(): Promise<void> {
    try {
      // Fetch and decode dark template from local public folder
      const darkResponse = await fetch(IDCardGenerator.DARK_TEMPLATE_PATH);
      if (!darkResponse.ok) throw new Error('Failed to load dark template from local storage');
      const darkBlob = await darkResponse.blob();
      this.templateDark = await createImageBitmap(darkBlob);

      // Fetch and decode light template from local public folder
      const lightResponse = await fetch(IDCardGenerator.LIGHT_TEMPLATE_PATH);
      if (!lightResponse.ok) throw new Error('Failed to load light template from local storage');
      const lightBlob = await lightResponse.blob();
      this.templateLight = await createImageBitmap(lightBlob);
    } catch (error) {
      console.error('Error loading templates:', error);
      throw error;
    }
  }

  async generateIDCards(data: IDCardData): Promise<{ dark: Blob; light: Blob }> {
    if (!this.templateDark || !this.templateLight) {
      await this.loadTemplates();
    }

    const [darkBlob, lightBlob] = await Promise.all([
      this.generateSingleCard(data, this.templateDark!, '#D4AF37', true),
      this.generateSingleCard(data, this.templateLight!, '#000000', false)
    ]);

    return { dark: darkBlob, light: lightBlob };
  }

  private async generateSingleCard(
    data: IDCardData, 
    template: ImageBitmap, 
    textColor: string,
    isDark: boolean
  ): Promise<Blob> {
    const canvas = new OffscreenCanvas(1536, 2752);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Failed to get canvas context');

    // Draw template
    ctx.drawImage(template, 0, 0, 1536, 2752);

    // Draw student photo if available
    if (data.photo_url) {
      try {
        const photoResponse = await fetch(data.photo_url);
        if (photoResponse.ok) {
          const photoBlob = await photoResponse.blob();
          const photoBitmap = await createImageBitmap(photoBlob);
          // Photo position: x=1044, y=145, width=345, height=509
          ctx.drawImage(photoBitmap, 1044, 145, 345, 509);
        }
      } catch (e) {
        console.warn('Failed to load student photo:', e);
      }
    }

    // Set text properties
    ctx.fillStyle = textColor;
    ctx.textBaseline = 'alphabetic';

    // Application ID (center aligned)
    ctx.textAlign = 'center';
    ctx.font = 'bold 48px Montserrat, sans-serif';
    ctx.fillText(data.application_id, 981, 1200);

    // Student Name (left aligned, uppercase)
    ctx.textAlign = 'left';
    ctx.font = 'bold 56px Montserrat, sans-serif';
    ctx.fillText(data.student_name.toUpperCase(), 133, 1410);

    // Date of Birth and Blood Group
    ctx.font = 'bold 42px Montserrat, sans-serif';
    ctx.fillText(this.formatDate(data.date_of_birth), 136, 1630);
    ctx.fillText(data.blood_group || 'N/A', 921, 1630);

    // Parent phones
    ctx.font = 'bold 38px Montserrat, sans-serif';
    const p1Phone = (data.parent1_phone || data.parent2_phone || '').toUpperCase();
    ctx.fillText(p1Phone, 317, 1980);
    const p2Phone = (data.parent2_phone && data.parent2_phone !== data.parent1_phone ? data.parent2_phone : '');
    ctx.fillText(p2Phone, 980, 1980);

    // Address (split into 2 lines)
    ctx.font = '34px Montserrat, sans-serif';
    const address = (data.address || '').toUpperCase();
    const { line1, line2 } = this.splitAddress(address);
    ctx.fillText(line1, 317, 2210);
    ctx.fillText(line2, 317, 2315);

    // Validity (center aligned)
    ctx.textAlign = 'center';
    const validYear = new Date().getFullYear() + 1;
    ctx.font = 'bold 44px Montserrat, sans-serif';
    ctx.fillText(`APRIL ${validYear}`, 853, 2490);

    // Convert to JPEG blob
    return canvas.convertToBlob({ type: 'image/jpeg', quality: 0.95 });
  }

  private formatDate(dateStr: string): string {
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
    } catch {
      return dateStr;
    }
  }

  private splitAddress(address: string): { line1: string; line2: string } {
    if (!address) return { line1: '', line2: '' };
    
    // Try to split at last space before 35 chars
    let splitPoint = address.lastIndexOf(' ', 35);
    if (splitPoint === -1) splitPoint = 35;
    
    const line1 = address.substring(0, splitPoint).trim();
    const line2 = address.substring(splitPoint).trim();
    
    return { line1, line2 };
  }
}
