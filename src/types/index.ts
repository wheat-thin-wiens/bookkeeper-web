import type { components } from './api'

export type { components, operations, paths } from './api'

type Schemas = components['schemas']

// Auth
export type AuthStatus = Schemas['AuthStatus']
export type CredentialsRequest = Schemas['CredentialsRequest']
export type CreateUserRequest = Schemas['CreateUserRequest']
export type UpdateUserRequest = Schemas['UpdateUserRequest']
export type User = Schemas['User']
export type CreateAPITokenRequest = Schemas['CreateAPITokenRequest']
export type APIToken = Schemas['APIToken']
export type CreatedAPIToken = Schemas['CreatedAPIToken']

// Errors
export type ApiError = Schemas['Error']

// Books & Catalog
export type Author = Schemas['Author']
export type AuthorSummary = Schemas['AuthorSummary']
export type TagSummary = Schemas['TagSummary']
export type BookFile = Schemas['BookFile']
export type Book = Schemas['Book']
export type ListBooksResult = Schemas['ListBooksResult']
export type IngestResult = Schemas['IngestResult']
export type ExtractedMetadataSummary = Schemas['ExtractedMetadataSummary']
export type DuplicateMatch = Schemas['DuplicateMatch']
export type PotentialDuplicateConflict = Schemas['PotentialDuplicateConflict']
export type UpdateBookInput = Schemas['UpdateBookInput']

// Reading, Bookmarks & Annotations
export type ReadingProgress = Schemas['ReadingProgress']
export type UpsertReadingProgressInput = Schemas['UpsertReadingProgressInput']
export type ReadingListItem = Schemas['ReadingListItem']
export type ReorderReadingListInput = Schemas['ReorderReadingListInput']
export type Bookmark = Schemas['Bookmark']
export type CreateBookmarkInput = Schemas['CreateBookmarkInput']
export type Rect = Schemas['Rect']
export type AnnotationPosition = Schemas['AnnotationPosition']
export type Annotation = Schemas['Annotation']
export type CreateAnnotationInput = Schemas['CreateAnnotationInput']
export type UpdateAnnotationInput = Schemas['UpdateAnnotationInput']
export type ImportPDFResult = Schemas['ImportPDFResult']

// Search
export type SearchHit = Schemas['SearchHit']
export type SearchResult = Schemas['SearchResult']

// Series
export type SeriesSummary = Schemas['SeriesSummary']
export type Series = Schemas['Series']
export type SeriesDetail = Schemas['SeriesDetail']
export type CreateSeriesInput = Schemas['CreateSeriesInput']
export type UpdateSeriesInput = Schemas['UpdateSeriesInput']

// Shelves
export type Shelf = Schemas['Shelf']
export type ShelfDetail = Schemas['ShelfDetail']
export type CreateShelfInput = Schemas['CreateShelfInput']
export type UpdateShelfInput = Schemas['UpdateShelfInput']

// External Metadata
export type MetadataSuggestion = Schemas['MetadataSuggestion']
export type MetadataSearchResult = Schemas['MetadataSearchResult']
