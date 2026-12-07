export class TemplateDto {
  id: string;
  type: string;
  skin: string;
  displayName: string;
  schemaJson: Record<string, any>;
  minAppVersion: string | null;
}
