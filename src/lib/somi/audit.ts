import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

// Metadata only: never copy customer notes, credentials or document bodies to the audit log.
export const auditChange: CollectionAfterChangeHook = async ({
  doc,
  operation,
  req,
  collection,
}) => {
  if (req.context.somiAudit || !req.user) return doc
  await req.payload.create({
    collection: 'somi-audit',
    req,
    overrideAccess: true,
    context: { somiAudit: true },
    data: {
      actor: String(req.user.id),
      action: operation,
      resource: collection.slug,
      resourceId: String(doc.id),
    },
  })
  return doc
}
export const auditDelete: CollectionAfterDeleteHook = async ({ doc, req, collection }) => {
  if (!req.user) return doc
  await req.payload.create({
    collection: 'somi-audit',
    req,
    overrideAccess: true,
    context: { somiAudit: true },
    data: {
      actor: String(req.user.id),
      action: 'delete',
      resource: collection.slug,
      resourceId: String(doc.id),
    },
  })
  return doc
}
