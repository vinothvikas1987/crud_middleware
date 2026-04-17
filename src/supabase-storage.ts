import { createClient, SupabaseClient } from '@supabase/supabase-js';

export class SupabaseStorageService {
  private client: SupabaseClient;
  private bucket: string;

  constructor(supabaseUrl: string, supabaseKey: string, bucket: string) {
    this.client = createClient(supabaseUrl, supabaseKey);
    this.bucket = bucket;
  }

  /**
   * Upload ID card to Supabase Storage
   */
  async uploadIDCard(
    applicationId: string, 
    darkBlob: Blob, 
    lightBlob: Blob
  ): Promise<{ darkUrl: string; lightUrl: string }> {
    const basePath = `ids/${applicationId}`;
    
    // Generate unique filenames
    const timestamp = Date.now();
    const darkPath = `${basePath}_${timestamp}.jpg`;
    const lightPath = `${basePath}_${timestamp}_2.jpg`;

    // Upload dark template
    const { error: darkError } = await this.client.storage
      .from(this.bucket)
      .upload(darkPath, darkBlob, {
        contentType: 'image/jpeg',
        upsert: true
      });

    if (darkError) {
      throw new Error(`Failed to upload dark ID card: ${darkError.message}`);
    }

    // Upload light template
    const { error: lightError } = await this.client.storage
      .from(this.bucket)
      .upload(lightPath, lightBlob, {
        contentType: 'image/jpeg',
        upsert: true
      });

    if (lightError) {
      throw new Error(`Failed to upload light ID card: ${lightError.message}`);
    }

    // Get public URLs
    const { data: darkData } = this.client.storage.from(this.bucket).getPublicUrl(darkPath);
    const { data: lightData } = this.client.storage.from(this.bucket).getPublicUrl(lightPath);

    return {
      darkUrl: darkData.publicUrl,
      lightUrl: lightData.publicUrl
    };
  }

  /**
   * Delete temporary ID card files with _TMP and _TMP_2 suffixes
   */
  async deleteTemporaryFiles(applicationId: string): Promise<void> {
    const basePath = `ids/${applicationId}`;
    const tempFiles = [
      `${basePath}_TMP.png`,
      `${basePath}_TMP_2.png`,
      `${basePath}_TMP.jpg`,
      `${basePath}_TMP_2.jpg`
    ];

    // Delete all temp files (ignore errors if they don't exist)
    await Promise.all(
      tempFiles.map(async (path) => {
        try {
          const { error } = await this.client.storage.from(this.bucket).remove([path]);
          if (error && !error.message.includes('Not found')) {
            console.warn(`Failed to delete temp file ${path}:`, error.message);
          }
        } catch (e) {
          console.warn(`Error deleting temp file ${path}:`, e);
        }
      })
    );
  }

  /**
   * Delete specific old ID card files when replacing
   */
  async deleteOldIDCards(urls: string[]): Promise<void> {
    const paths = urls
      .map(url => this.extractPathFromUrl(url))
      .filter((p): p is string => p !== null);

    if (paths.length === 0) return;

    const { error } = await this.client.storage.from(this.bucket).remove(paths);
    if (error) {
      console.warn('Failed to delete old ID cards:', error.message);
    }
  }

  private extractPathFromUrl(url: string): string | null {
    try {
      const urlObj = new URL(url);
      // Extract path after /object/public/{bucket}/
      const match = urlObj.pathname.match(/\/object\/public\/[^/]+\/(.+)/);
      return match ? match[1] : null;
    } catch {
      return null;
    }
  }

  /**
   * Get photo from Supabase storage
   */
  async getPhotoUrl(path: string): Promise<string | null> {
    const { data } = this.client.storage.from(this.bucket).getPublicUrl(path);
    return data?.publicUrl || null;
  }
}
