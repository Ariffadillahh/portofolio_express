import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL as string;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string;
const bucketName = process.env.SUPABASE_STORAGE_BUCKET as string;

export const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

export async function uploadToSupabase(
  buffer: Buffer,
  filePath: string,
  contentType = "application/octet-stream",
): Promise<{ url: string; path: string }> {
  const { error } = await supabase.storage
    .from(bucketName)
    .upload(filePath, buffer, {
      contentType,
      upsert: true,
    });

  if (error) {
    throw Object.assign(
      new Error(`Gagal upload ke Supabase: ${error.message}`),
      {
        status: 500,
      },
    );
  }

  const { data } = supabase.storage.from(bucketName).getPublicUrl(filePath);

  return {
    url: data.publicUrl,
    path: filePath,
  };
}

export async function deleteFromSupabase(filePath: string): Promise<void> {
  const { error } = await supabase.storage.from(bucketName).remove([filePath]);
  if (error) {
    throw new Error(`Gagal hapus file di Supabase: ${error.message}`);
  }
}
