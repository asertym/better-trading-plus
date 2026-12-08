import { DragHandle, SortableItem, SortableGroup } from '../../../components/Sortable'
import type { SortableData } from '../../../components/sortableCollision'
import { Icon } from '../../../components/Icon'
import { Menu } from './Menu'
import { hideBookmarkPricesId, useSettingsStore } from '../../../stores/settings'
import { type Trade, type TradePriceSnapshot } from '../../../lib/bookmarks/storage'
import { bookmarkUrl } from '@/integrations/poe-trade/navigation'
import { timeAgo } from '@/lib/timeAgo'
import { BookmarkLiveAction } from '@/features/liveSearch/BookmarkLiveAction'

// "12 c ▼ · 523 listings · 3 days ago": the last observed price, its change since
// the visit before (chaos-normalized), the listing count, and when it was seen.
function TradeStats({ price }: { price: TradePriceSnapshot }) {
    const change =
        price.chaos != null && price.previous?.chaos != null && price.chaos !== price.previous.chaos
            ? price.chaos < price.previous.chaos
                ? 'down'
                : 'up'
            : undefined
    const count =
        price.count != null
            ? `${price.count}${price.countExact ? '' : '+'} listing${price.count === 1 ? '' : 's'}`
            : undefined
    const when = price.at ? timeAgo(price.at) : undefined
    return (
        <span
            className="flex shrink-0 whitespace-nowrap items-center gap-2 bt-trade-price"
            title={
                change && price.previous
                    ? `Lowest was ${price.previous.amount} ${price.previous.currency} the visit before`
                    : 'Last observed price'
            }>
            {' '}
            {price.amount}
            {price.icon ? (
                <img src={price.icon} alt={price.currency} />
            ) : (
                <small>{price.currency}</small>
            )}
            {change && (
                <small
                    className={change === 'down' ? 'text-emerald-600!' : 'text-red-600!'}
                    aria-hidden>
                    {change === 'down' ? '▼' : '▲'}
                </small>
            )}
            {[count, when].filter(Boolean).map((part) => (
                <small key={part}>{` \u00B7 ${part}`}</small>
            ))}
        </span>
    )
}

// The visible content of a trade row. Shared with the drag overlay so the dragged
// preview matches the row exactly.
export function TradeLabel({ trade, invalid = false }: { trade: Trade; invalid?: boolean }) {
    const hidePrices = useSettingsStore((s) => s.disabled.includes(hideBookmarkPricesId))
    return (
        <>
            <div className="flex items-center">
                {trade.completedAt && (
                    <span className="bt-completed" aria-label="Completed">
                        <Icon name="check" className="size-5! mr-2" />
                    </span>
                )}
                {trade.title}
            </div>
            {!hidePrices && trade.lastObservedPrice && (
                <TradeStats price={trade.lastObservedPrice} />
            )}
            {invalid && <small className="bt-invalid-link"> — Link unavailable</small>}
        </>
    )
}

export function TradeList({
    folderId,
    trades,
    onComplete,
    onEdit,
    onCopy,
    onLocation,
    onMoveUp,
    onDelete,
}: {
    folderId: string
    trades: Trade[]
    onComplete: (trade: Trade) => void
    onEdit: (trade: Trade) => void
    onCopy: (trade: Trade) => void
    onLocation: (trade: Trade) => void
    onMoveUp: (trade: Trade) => void
    onDelete: (trade: Trade) => void
}) {
    return (
        <SortableGroup ids={trades.map((trade) => trade.id)}>
            {trades.map((trade) => {
                const url = bookmarkUrl(trade)
                const data: SortableData = { kind: 'trade', folderId }
                return (
                    <SortableItem key={trade.id} id={trade.id} data={data} className="bt-trade-row">
                        <a
                            className={`flex flex-1 flex-col justify-between gap-2 underline ${trade.completedAt ? 'text-emerald-600!' : ''}`}
                            href={url}
                            draggable={false}
                            aria-disabled={!url}>
                            <TradeLabel trade={trade} invalid={!url} />
                        </a>

                        <Menu label={'Actions for ' + trade.title}>
                            <button onClick={() => onComplete(trade)}>
                                <Icon name="check" className="size-5! mr-2" />
                                {trade.completedAt ? 'Reopen trade' : 'Complete trade'}
                            </button>
                            <button onClick={() => onLocation(trade)}>
                                <Icon name="update" className="size-5! mr-2" />
                                Update to current search
                            </button>
                            <button onClick={() => onEdit(trade)}>
                                <Icon name="edit" className="size-5! mr-2" />
                                Rename
                            </button>
                            <button disabled={!url} onClick={() => onCopy(trade)}>
                                <Icon name="copy" className="size-5! mr-2" />
                                Copy trade URL
                            </button>
                            {trade.location.type === 'search' && (
                                <>
                                    <a
                                        aria-disabled={!bookmarkUrl(trade, { live: true })}
                                        href={bookmarkUrl(trade, { live: true })}>
                                        <Icon name="fire" className="size-5! mr-2" />
                                        Open live search
                                    </a>
                                    <BookmarkLiveAction trades={[trade]} />
                                </>
                            )}

                            <button onClick={() => onDelete(trade)}>
                                <Icon name="delete" className="size-5! mr-2" />
                                Delete trade
                            </button>
                        </Menu>
                        <DragHandle label={'Drag ' + trade.title + ' to move'}>
                            <Icon name="sort" />
                        </DragHandle>
                    </SortableItem>
                )
            })}
        </SortableGroup>
    )
}
