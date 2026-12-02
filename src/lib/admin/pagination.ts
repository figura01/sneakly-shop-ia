// Partagé serveur / navigateur : calculé par la page serveur, passé à <DataPagination>.

/** Adresses de pagination à passer à <DataPagination>, à partir de la fonction d'URL d'une liste. */
export function paginationHrefs<P extends { page: number; perPage: number }>(
  params: P,
  pageCount: number,
  sizes: readonly number[],
  href: (p: P) => string,
) {
  const at = (page: number) => href({ ...params, page: Math.min(Math.max(1, page), pageCount) });
  return {
    firstHref: at(1),
    prevHref: at(params.page - 1),
    nextHref: at(params.page + 1),
    lastHref: at(pageCount),
    sizeHrefs: Object.fromEntries(sizes.map((n) => [String(n), href({ ...params, perPage: n, page: 1 })])),
  };
}
