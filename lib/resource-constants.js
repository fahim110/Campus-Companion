// Keep these values aligned with the ResourceType enum in prisma/schema.prisma.
export const RESOURCE_TYPES = [
  "LECTURE_NOTE",
  "SLIDES",
  "PAST_PAPER",
  "LAB_REPORT",
  "STUDY_GUIDE",
  "BOOK_REFERENCE",
  "OTHER",
];

export const ALLOWED_FILE_EXTENSIONS = new Set([
  ".pdf",
  ".doc",
  ".docx",
  ".ppt",
  ".pptx",
  ".txt",
  ".png",
  ".jpg",
  ".jpeg",
]);

export const MAX_FILE_SIZE = 10 * 1024 * 1024;
