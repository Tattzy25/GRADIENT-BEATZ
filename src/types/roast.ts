export interface RoastFeatureMetadata {
  id?: string;
  name?: string;
  category?: string;
  badge?: string;
  tags?: string[];
  description?: string;
  deducting_amount?: number;
  [key: string]: unknown;
}

export interface RoastFeature {
  id: string;
  name: string;
  category: string;
  badge: string;
  tags: string[];
  description: string;
  deductingAmount: number;
  score?: number;
}

export interface UploadedPhoto {
  id: string;
  name: string;
  mimeType: string;
  /** Raw base64 bytes ONLY — never includes data:*;base64, prefix */
  rawBase64: string;
  /** Object URL for fast browser rendering */
  previewUrl: string;
  sizeBytes: number;
  source: 'upload' | 'camera';
}

export type GenerationStage =
  | 'idle'
  | 'fetching_prompt'
  | 'deducting_beatz'
  | 'recording_track';

export interface GeneratedTrack {
  id: string;
  featureId: string;
  featureName: string;
  category: string;
  deductingAmount: number;
  createdAt: string;
  mimeType: string;
  audioBlob: Blob;
  audioUrl: string;
  lyrics: string;
  filename: string;
  photoPreviews: string[];
}

export type DeductOutcome =
  | { outcome: 'success'; status: string; raw: unknown }
  | { outcome: 'customer_not_found'; message: string; httpStatus: number; raw: unknown }
  | { outcome: 'insufficient_beatz'; message: string; httpStatus: number; raw: unknown }
  | { outcome: 'error'; message: string; httpStatus: number; raw: unknown };

export type CustomerIdSource =
  | 'upform_window'
  | 'beatz_widget_dom'
  | 'post_message'
  | 'url_param'
  | 'none';

export interface CustomerIdentity {
  customerId: string | null;
  source: CustomerIdSource;
  email?: string | null;
  firstName?: string | null;
}
