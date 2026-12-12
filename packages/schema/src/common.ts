import { z } from "zod";
import { SCHEMA_VERSION } from "./version";

const [CURRENT_MAJOR, CURRENT_MINOR] = SCHEMA_VERSION.split(".").map(Number);

/**
 * True for `SCHEMA_VERSION` and every earlier version of the same major: a MINOR bump only
 * adds optional fields and types, so documents written before it stay valid (ADR-117).
 */
export function isReadableSchemaVersion(version: string): boolean {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) return false;
  return Number(match[1]) === CURRENT_MAJOR && Number(match[2]) <= (CURRENT_MINOR ?? 0);
}

/**
 * The `schemaVersion` of a document: new documents carry `SCHEMA_VERSION`; earlier minor
 * versions of the same major are still read.
 */
export const schemaVersionSchema = z
  .string()
  .refine(isReadableSchemaVersion, `schemaVersion must be ${SCHEMA_VERSION} or an earlier 1.x`);

/** Lower/upper case hex, exactly 64 characters. */
export const sha256Schema = z
  .string()
  .regex(/^[0-9a-fA-F]{64}$/, "must be a sha-256 hex digest (64 hex chars)");

/** 0-based page index. */
export const pageIndexSchema = z.number().int().min(0);

/** Confidence between 0 and 1. */
export const confidenceSchema = z.number().min(0).max(1);

/**
 * Box in PDF page coordinates, origin at the top-left corner, in points.
 * Used by blocks, tag hints and non-text regions.
 */
export const bboxSchema = z.strictObject({
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().finite().min(0),
  height: z.number().finite().min(0),
});

export type BBox = z.infer<typeof bboxSchema>;

/** Heading levels 1..6 (SCHEMA.md §2). */
export const levelSchema = z.number().int().min(1).max(6);
