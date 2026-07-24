import { Schema } from "effect";

export const RepoPath = Schema.String.pipe(Schema.brand("RepoPath"));
export type RepoPath = Schema.Schema.Type<typeof RepoPath>;

export const Frontmatter = Schema.Struct({
  type: Schema.optional(Schema.String),
  title: Schema.optional(Schema.String),
  description: Schema.optional(Schema.String),
  tags: Schema.optional(Schema.Array(Schema.String)),
  customer: Schema.optional(Schema.String),
  systems: Schema.optional(Schema.Array(Schema.String)),
  status: Schema.optional(Schema.String),
  owner: Schema.optional(Schema.String),
  date: Schema.optional(Schema.Union(Schema.String, Schema.DateFromSelf)),
  deck: Schema.optional(Schema.Record({ key: Schema.String, value: Schema.Unknown }))
});
export type Frontmatter = Schema.Schema.Type<typeof Frontmatter>;

export const Heading = Schema.Struct({
  depth: Schema.Number,
  text: Schema.String,
  slug: Schema.String
});
export type Heading = Schema.Schema.Type<typeof Heading>;

export const LinkKind = Schema.Literal(
  "local-doc",
  "external",
  "source-context",
  "broken-local",
  "anchor",
  "asset"
);
export type LinkKind = Schema.Schema.Type<typeof LinkKind>;

export const DocLink = Schema.Struct({
  kind: LinkKind,
  href: Schema.String,
  label: Schema.String,
  sourcePath: RepoPath,
  targetPath: Schema.optional(RepoPath),
  anchor: Schema.optional(Schema.String)
});
export type DocLink = Schema.Schema.Type<typeof DocLink>;

export const DeckMetadata = Schema.Struct({
  theme: Schema.optional(Schema.String),
  aspectRatio: Schema.optional(Schema.Literal("16:9", "4:3")),
  presenterNotes: Schema.optional(Schema.Boolean)
});
export type DeckMetadata = Schema.Schema.Type<typeof DeckMetadata>;

export const SlideLayout = Schema.Literal(
  "default",
  "cover",
  "center",
  "two-cols",
  "image-left",
  "image-right"
);
export type SlideLayout = Schema.Schema.Type<typeof SlideLayout>;

export const SlideMetadata = Schema.Struct({
  layout: Schema.optional(Schema.String),
  title: Schema.optional(Schema.String),
  class: Schema.optional(Schema.String),
  background: Schema.optional(Schema.String),
  transition: Schema.optional(Schema.String),
  hide: Schema.optional(Schema.Boolean),
  unknownKeys: Schema.Array(Schema.String)
});
export type SlideMetadata = Schema.Schema.Type<typeof SlideMetadata>;

export const NoteSection = Schema.Struct({
  index: Schema.Number,
  body: Schema.String
});
export type NoteSection = Schema.Schema.Type<typeof NoteSection>;

export const Slide = Schema.Struct({
  id: Schema.String,
  index: Schema.Number,
  title: Schema.String,
  metadata: SlideMetadata,
  body: Schema.String,
  notes: Schema.optional(Schema.String),
  noteSections: Schema.Array(NoteSection),
  headings: Schema.Array(Heading),
  links: Schema.Array(DocLink)
});
export type Slide = Schema.Schema.Type<typeof Slide>;

export const Deck = Schema.Struct({
  path: RepoPath,
  title: Schema.String,
  metadata: DeckMetadata,
  slides: Schema.Array(Slide)
});
export type Deck = Schema.Schema.Type<typeof Deck>;

export const Concept = Schema.Struct({
  path: RepoPath,
  absolutePath: Schema.String,
  editorUrl: Schema.String,
  bundle: Schema.optional(Schema.String),
  isIndex: Schema.Boolean,
  frontmatter: Frontmatter,
  frontmatterError: Schema.optional(Schema.String),
  title: Schema.String,
  description: Schema.optional(Schema.String),
  tags: Schema.Array(Schema.String),
  body: Schema.String,
  raw: Schema.String,
  headings: Schema.Array(Heading),
  links: Schema.Array(DocLink),
  deck: Schema.optional(Deck)
});
export type Concept = Schema.Schema.Type<typeof Concept>;

export const BundleSummary = Schema.Struct({
  name: Schema.String,
  path: RepoPath,
  indexPath: RepoPath,
  title: Schema.String,
  description: Schema.optional(Schema.String),
  conceptCount: Schema.Number,
  validationCount: Schema.Number
});
export type BundleSummary = Schema.Schema.Type<typeof BundleSummary>;

export const ValidationSeverity = Schema.Literal("error", "warning");
export type ValidationSeverity = Schema.Schema.Type<typeof ValidationSeverity>;

export const ValidationFinding = Schema.Struct({
  severity: ValidationSeverity,
  code: Schema.String,
  path: RepoPath,
  message: Schema.String,
  detail: Schema.optional(Schema.String)
});
export type ValidationFinding = Schema.Schema.Type<typeof ValidationFinding>;

export const Backlink = Schema.Struct({
  sourcePath: RepoPath,
  sourceTitle: Schema.String,
  label: Schema.String,
  href: Schema.String
});
export type Backlink = Schema.Schema.Type<typeof Backlink>;

export const ConceptDetail = Schema.Struct({
  concept: Concept,
  backlinks: Schema.Array(Backlink),
  validation: Schema.Array(ValidationFinding)
});
export type ConceptDetail = Schema.Schema.Type<typeof ConceptDetail>;

export const RepoIndex = Schema.Struct({
  root: Schema.String,
  title: Schema.String,
  bundles: Schema.Array(BundleSummary),
  concepts: Schema.Array(Concept),
  validation: Schema.Array(ValidationFinding),
  generatedAt: Schema.String
});
export type RepoIndex = Schema.Schema.Type<typeof RepoIndex>;

export const SearchQuery = Schema.Struct({
  q: Schema.String,
  limit: Schema.optional(Schema.Number)
});
export type SearchQuery = Schema.Schema.Type<typeof SearchQuery>;

export const SearchResult = Schema.Struct({
  path: RepoPath,
  title: Schema.String,
  bundle: Schema.optional(Schema.String),
  description: Schema.optional(Schema.String),
  score: Schema.Number,
  matches: Schema.Array(Schema.String)
});
export type SearchResult = Schema.Schema.Type<typeof SearchResult>;

export const SearchResults = Schema.Struct({
  query: Schema.String,
  results: Schema.Array(SearchResult)
});
export type SearchResults = Schema.Schema.Type<typeof SearchResults>;

export const Relationship = Schema.Struct({
  sourcePath: RepoPath,
  sourceTitle: Schema.String,
  targetPath: RepoPath,
  targetTitle: Schema.String,
  label: Schema.String,
  kind: LinkKind
});
export type Relationship = Schema.Schema.Type<typeof Relationship>;

export const CreateConceptInput = Schema.Struct({
  bundle: Schema.String,
  slug: Schema.String,
  title: Schema.String,
  type: Schema.String,
  description: Schema.optional(Schema.String),
  tags: Schema.optional(Schema.Array(Schema.String)),
  deck: Schema.optional(Schema.Boolean)
});
export type CreateConceptInput = Schema.Schema.Type<typeof CreateConceptInput>;

export const CreateConceptResult = Schema.Struct({
  path: RepoPath,
  absolutePath: Schema.String,
  editorUrl: Schema.String
});
export type CreateConceptResult = Schema.Schema.Type<typeof CreateConceptResult>;

export const ConvertConceptToDeckInput = Schema.Struct({
  path: RepoPath
});
export type ConvertConceptToDeckInput = Schema.Schema.Type<typeof ConvertConceptToDeckInput>;
