import type { NotificationTemplate } from './template-catalog';

const PLACEHOLDER = /{{\s*([a-zA-Z][a-zA-Z0-9]*)\s*}}/g;

export class NotificationTemplateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotificationTemplateError';
  }
}

function renderText(source: string, variables: Readonly<Record<string, string | number>>): string {
  const missing = new Set<string>();
  const rendered = source.replace(PLACEHOLDER, (_match, name: string) => {
    const value = variables[name];
    if (value === undefined) {
      missing.add(name);
      return '';
    }
    return String(value);
  });

  if (missing.size > 0) {
    throw new NotificationTemplateError(`Missing template variables: ${[...missing].sort().join(', ')}`);
  }
  return rendered;
}

export function renderNotificationTemplate(
  template: NotificationTemplate,
  variables: Readonly<Record<string, string | number>>,
): { subject: string | null; body: string } {
  return {
    subject: template.subject === null ? null : renderText(template.subject, variables),
    body: renderText(template.body, variables),
  };
}
