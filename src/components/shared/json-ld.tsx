/**
 * Structured data for search engines (schema.org JSON-LD). Rendered as a plain <script> on the
 * server, `<` escaped so text from the database can't close the tag (Next guide: json-ld).
 */
export function JsonLd({ data }: { data: object | object[] }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
