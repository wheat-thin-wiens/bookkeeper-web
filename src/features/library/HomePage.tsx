import { BookRow } from './BookRow'
import {
  useContinueReadingBooks,
  useReadBookIds,
  useReadingListBooks,
  useRecentlyAddedBooks,
} from './queries'

const ROW_LIMIT = 20

export function HomePage() {
  const continueReading = useContinueReadingBooks(ROW_LIMIT)
  const readingList = useReadingListBooks()
  const recentlyAdded = useRecentlyAddedBooks(ROW_LIMIT)
  const readBookIds = useReadBookIds()

  return (
    <div className="space-y-8">
      <BookRow
        title="Continue Reading"
        books={continueReading.books}
        progressByBookId={continueReading.progressByBookId}
        readBookIds={readBookIds}
        isPending={continueReading.isPending}
        error={continueReading.error}
        onRetry={() => void continueReading.refetch()}
        hideWhenEmpty
      />

      <BookRow
        title="Reading List"
        books={readingList.books}
        readBookIds={readBookIds}
        isPending={readingList.isPending}
        error={readingList.error}
        onRetry={() => void readingList.refetch()}
        hideWhenEmpty
      />

      <BookRow
        title="Recently Added"
        books={recentlyAdded.data?.items ?? []}
        readBookIds={readBookIds}
        isPending={recentlyAdded.isPending}
        error={recentlyAdded.error}
        onRetry={() => void recentlyAdded.refetch()}
        emptyMessage="No books have been added yet."
      />
    </div>
  )
}
