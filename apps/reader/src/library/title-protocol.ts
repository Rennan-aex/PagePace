export interface TitleRequest {
  url: string;
  fileName: string;
}

/** What the first pages say (REV-X02); both fields absent when nothing was found. */
export interface TitleResponse {
  title?: string;
  author?: string;
}
