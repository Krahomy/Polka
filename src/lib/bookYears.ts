import type { Book } from '../app/components/bookData';

export const currentYear = () => new Date().getFullYear();

// Year the book was finished, in local time.
// Old finished books without a date count as this year, so they don't disappear.
export function getFinishedYear(book: Book): number {
  return book.finishedAt ? new Date(book.finishedAt).getFullYear() : currentYear();
}

// Finished books of one year, oldest first
export function finishedInYear(books: Book[], year: number): Book[] {
  return books
    .filter((book) => book.status === 'Finished' && getFinishedYear(book) === year)
    .sort((a, b) => (a.finishedAt ?? 0) - (b.finishedAt ?? 0));
}

// Finished books from earlier years, newest year first
export function pastYearsShelves(books: Book[]): Array<{ year: number; books: Book[] }> {
  const thisYear = currentYear();
  const years = new Set(
    books
      .filter((book) => book.status === 'Finished')
      .map(getFinishedYear)
      .filter((year) => year < thisYear),
  );
  return [...years]
    .sort((a, b) => b - a)
    .map((year) => ({ year, books: finishedInYear(books, year) }));
}

// 1 книга, 2 книги, 5 книг
export function booksCountLabel(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} книга`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} книги`;
  return `${n} книг`;
}
