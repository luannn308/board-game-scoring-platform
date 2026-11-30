/**
 * Helper to format pagination results
 */
export const formatPagination = (results: any[], totalResults: number, page: number, limit: number) => {
  const totalPages = Math.ceil(totalResults / limit);
  return {
    results,
    totalResults,
    page: Number(page),
    limit: Number(limit),
    totalPages,
  };
};
