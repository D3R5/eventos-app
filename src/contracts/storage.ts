export interface LocalImage {
  uri: string;
  mimeType: string;
}

export interface StoredImage {
  path: string;
  url: string;
}

export interface ImageStorage {
  uploadEventImage(image: LocalImage): Promise<StoredImage>;
}
