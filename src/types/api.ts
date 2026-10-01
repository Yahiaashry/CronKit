export interface ApiMeta {
  request_id: string;
  version: string;
}

export interface Warning {
  code: string;
  message: string;
}

export interface CronIssue {
  field: string;
  message: string;
}
