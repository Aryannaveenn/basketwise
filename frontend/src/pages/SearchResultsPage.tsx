import { useEffect, useState } from 'react'
import { MdAdd, MdCheck } from 'react-icons/md'
import { useNavigate, useSearchParams } from 'react-router'

import { getProductsPage } from '@/api/client'
import type { Product, Retailer } from '@/api/client'

import NoIndex from '@/components/NoIndex'
import RetailerFilter from '@/components/RetailerFilter'
import { RETAILER_FILTER_VALUES } from '@/components/storePrices'
import SortMenu from '@/components/browse/SortMenu'
import { SORT_OPTIONS, sortProducts } from '@/components/browse/browseSort'
import SearchResultItem from '@/components/search/SearchResultItem'
import { useCart } from '@/context/useCart'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 24

export default function SearchResultsPage() {
  const navigate = useNavigate()

  const { addedIds, add, remove } = useCart()

  const [searchParams, setSearchParams] = useSearchParams()

  const query = searchParams.get('q')?.trim() ?? ''

  const retailerParam = searchParams.get('retailer')
  const retailer = RETAILER_FILTER_VALUES.includes(retailerParam ?? '')
    ? (retailerParam ?? '')
    : ''

  const sortParam = searchParams.get('sort')
  const sort = SORT_OPTIONS.some((opt) => opt.value === sortParam)
    ? (sortParam ?? '')
    : ''

  function updateParam(key: string, value: string) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (!value) {
          next.delete(key)
        } else {
          next.set(key, value)
        }
        return next
      },
      { replace: true },
    )
  }

  // Results remember which search they answer, so "loading" and an empty query
  // are derived during render instead of being reset inside the effect.
  const requestKey = query ? `${retailer}|${query}` : ''

  const [results, setResults] = useState<{
    key: string
    items: Product[]
    total: number
    error: boolean
  }>({ key: '', items: [], total: 0, error: false })

  const [loadingMore, setLoadingMore] = useState(false)

  const current = results.key === requestKey

  const loading = Boolean(query) && !current

  const items = current ? results.items : []

  const total = current ? results.total : 0

  const error = current && results.error

  useEffect(() => {
    if (!query) return

    const controller = new AbortController()

    getProductsPage(
      {
        q: query,
        retailer: (retailer || undefined) as Retailer | undefined,
        limit: PAGE_SIZE,
        offset: 0,
      },
      controller.signal,
    )
      .then(({ data, total: resultTotal }) => {
        setResults({
          key: requestKey,
          items: data,
          total: resultTotal ?? data.length,
          error: false,
        })
      })
      .catch((fetchError) => {
        if (!controller.signal.aborted) {
          console.error('Search results failed', fetchError)

          setResults({ key: requestKey, items: [], total: 0, error: true })
        }
      })

    return () => controller.abort()
  }, [query, retailer, requestKey])

  async function loadMore() {
    const key = requestKey

    setLoadingMore(true)
    setResults((prev) => ({ ...prev, error: false }))

    try {
      const { data, total: resultTotal } = await getProductsPage({
        q: query,
        retailer: (retailer || undefined) as Retailer | undefined,
        limit: PAGE_SIZE,
        offset: items.length,
      })

      // Drop the page if the shopper changed the search while it loaded.
      setResults((prev) =>
        prev.key === key
          ? {
              ...prev,
              items: [...prev.items, ...data],
              total: resultTotal ?? prev.items.length + data.length,
            }
          : prev,
      )
    } catch (fetchError) {
      console.error('Loading more search results failed', fetchError)

      setResults((prev) => (prev.key === key ? { ...prev, error: true } : prev))
    } finally {
      setLoadingMore(false)
    }
  }

  // Sorting is client-side, so it only orders the pages loaded so far --
  // same caveat Browse has.
  const sortedItems = sortProducts(items, sort, retailer)

  return (
    <main className="w-full px-6 py-9 lg:px-8 xl:px-12 2xl:px-16">
      {/* Search result pages are endless and often empty; Browse and Product
          are the pages worth indexing. */}
      <NoIndex />
      <div className="mx-auto w-full max-w-6xl">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-2 border-b border-bw-line pb-4">
          <div>
            <p className="text-[10.5px] font-bold tracking-[.14em] text-bw-green uppercase">
              Search
            </p>

            <h1 className="mt-1 text-[30px] text-bw-ink">
              {query ? `Results for “${query}”` : 'Search groceries'}
            </h1>
          </div>

          {!loading && query && (
            <span className="text-xs text-bw-muted">
              {total} result
              {total === 1 ? '' : 's'}
            </span>
          )}
        </div>

        {query && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-bw-line pb-3.5">
            <RetailerFilter
              label="Filter by store"
              value={retailer}
              onChange={(value: string) => updateParam('retailer', value)}
            />

            <SortMenu
              value={sort}
              onChange={(value: string) => updateParam('sort', value)}
            />
          </div>
        )}

        {loading ? (
          <div className="space-y-2" aria-hidden="true">
            {Array.from({
              length: 6,
            }).map((_, index) => (
              <div
                key={index}
                className="animate-bw-skeleton h-[118px] rounded-xl bg-bw-panel"
              />
            ))}
          </div>
        ) : !query ? (
          <p className="text-sm text-bw-muted">
            Enter a grocery name in the search bar above.
          </p>
        ) : sortedItems.length === 0 ? (
          <p className="text-sm text-bw-muted">
            No groceries matched “{query}”.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {sortedItems.map((product) => {
                const added = Boolean(addedIds[product.id])

                return (
                  <div
                    key={product.id}
                    className="relative rounded-xl border border-bw-line bg-bw-surface transition-colors hover:bg-bw-panel"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/product/${encodeURIComponent(product.id)}`)
                      }
                      className="w-full rounded-xl p-3 text-left focus-visible:ring-2 focus-visible:ring-bw-green focus-visible:outline-none"
                    >
                      <SearchResultItem product={product} />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        added ? remove(product.id) : add(product.id, 1)
                      }
                      aria-label={
                        added ? 'Remove from basket' : 'Add to basket'
                      }
                      title={added ? 'Remove from basket' : 'Add to basket'}
                      className={cn(
                        'absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full border border-bw-line bg-white text-bw-ink transition-colors',
                        'hover:border-bw-green hover:bg-bw-green hover:text-white',
                        'focus-visible:ring-2 focus-visible:ring-bw-green focus-visible:outline-none',
                        added && 'border-bw-green bg-bw-green text-white',
                      )}
                    >
                      {added ? (
                        <MdCheck className="h-4 w-4" />
                      ) : (
                        <MdAdd className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                )
              })}
            </div>

            {items.length < total && (
              <div className="mt-6 flex justify-center">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={loadMore}
                  className="rounded-full border border-bw-ink px-5 py-2.5 text-xs font-semibold text-bw-ink hover:bg-bw-panel disabled:opacity-50"
                >
                  {loadingMore ? 'Loading…' : 'Load more'}
                </button>
              </div>
            )}
          </>
        )}

        {error && (
          <p className="mt-4 text-xs text-red-700">
            Something went wrong while loading results. Please try again.
          </p>
        )}
      </div>
    </main>
  )
}
