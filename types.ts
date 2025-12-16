export interface StreamState {
  isConnected: boolean;
  isStreaming: boolean;
  error: string | null;
}

export interface AudioVolumeState {
  inputVolume: number; // 0.0 to 1.0
  outputVolume: number; // 0.0 to 1.0
}

export interface Transcript {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
  isFinal: boolean;
}