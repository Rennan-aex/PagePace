export interface TitleRequest {
  url: string;
  fileName: string;
}

/** What the first pages say (REV-X02); both fields absent when nothing was found. */
export interface TitleResponse {
  title?: string;
  author?: string;
  /** Time the worker spent reading the first pages, for the measure. */
  readMs?: number;
}
