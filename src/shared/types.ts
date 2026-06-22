export type EditorType = 'html' | 'latex';

export interface ProjectMeta {
  id: string;
  type: EditorType;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export interface ProjectRecord {
  id: string;
  type: EditorType;
  schemaVersion: number;
  data: unknown;
}

export interface ProjectFile {
  format: 'doc-editor-project';
  version: 1;
  project: Omit<ProjectMeta, 'id'>;
  data: unknown;
}
