import { bookmarkUrl } from '../../../integrations/poe-trade/navigation'
import { BookmarkLiveAction } from '../../liveSearch/BookmarkLiveAction'
import { useState } from 'react'
import { Collapsible } from '../../../components/Collapsible'
import { Dialog } from '../../../components/Dialog'
import { serialize } from '../../../lib/bookmarks/export'
import { currentLocation } from '../../../integrations/poe-trade/location'
import { getFirstListingPrice } from '../../../lib/results/pageCapture'
import { type Folder, type Trade } from '../../../lib/bookmarks/storage'
import { recommendTitle } from '../../../integrations/poe-trade/searchPanel'
import { searchItemName } from '../../../integrations/poe-trade/searchQuery'
import { useFolderTrades } from '../hooks/useFolderTrades'
import { FolderHeader } from './FolderHeader'
import { TradeEditorDialog } from './TradeEditorDialog'
import { TradeList } from './TradeList'

type Props = {
  folder: Folder
  expanded: boolean
  isDropTarget?: boolean
  onToggle: () => void
  onEdit: () => void
  onArchive: () => void
  onRemove: () => Promise<void>
  /** Locally held trades (live drag preview / pending drop); falls back to the query data. */
  previewTrades?: Trade[]
}

export function FolderView({
  folder,
  expanded,
  isDropTarget = false,
  onToggle,
  onEdit,
  onArchive,
  onRemove,
  previewTrades,
}: Props) {
  const [deleteFolder, setDeleteFolder] = useState(false)
  const [draft, setDraft] = useState<Trade | null>(null)
  const [deleting, setDeleting] = useState<Trade | null>(null)
  const [exported, setExported] = useState<string | null>(null)
  const [error, setError] = useState('')
  const { trades, mutation } = useFolderTrades(folder.id)
  const items = previewTrades ?? trades.data ?? []
  const save = (next: Trade[], onSuccess?: () => void) => mutation.mutate(next, { onSuccess })
  const update = (trade: Trade, change: Partial<Trade>) =>
    save(items.map((item) => (item.id === trade.id ? { ...item, ...change } : item)))
  const updateLocation = (trade: Trade) => {
    const { league: _, ...location } = currentLocation()
    if (location.slug) update(trade, { location })
  }
  const moveUp = (trade: Trade) => {
    const next = [...items]
    const index = next.indexOf(trade)
    if (index > 0) {
      ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
      save(next)
    }
  }
  const register = async () => {
    const { league: _, ...location } = currentLocation()
    if (!location.slug) return setError('Run a trade search before registering it.')
    const price = getFirstListingPrice()
    setDraft({
      id: crypto.randomUUID(),
      // The item name decoded from the slug beats the panel read, which is empty
      // on pages loaded straight from an encoded url.
      title: (await searchItemName(location.slug, '', location.version)) || recommendTitle(),
      location,
      completedAt: null,
      ...(price ? { lastObservedPrice: price } : {}),
    })
  }
  return (
    <div className={isDropTarget ? 'bt-folder is-drop-target' : 'bt-folder'}>
      <FolderHeader
        folder={folder}
        expanded={expanded}
        onToggle={onToggle}
        onEdit={onEdit}
        onArchive={onArchive}
        onDelete={() => setDeleteFolder(true)}
        onExport={() => setExported(serialize(folder, items))}
        canExport={Boolean(trades.data)}
        liveAction={!folder.archivedAt && <BookmarkLiveAction trades={items} folder />}
      />
      <Collapsible open={expanded && !folder.archivedAt}>
        <div className="bt-folder-body">
          <TradeList
            folderId={folder.id}
            trades={items}
            onComplete={(trade) => {
              const completing = !trade.completedAt
              const updated: Trade = {
                ...trade,
                completedAt: completing ? new Date().toISOString() : null,
              }
              // Completed trades sink to the end of the list.
              save(
                completing
                  ? [...items.filter((item) => item.id !== trade.id), updated]
                  : items.map((item) => (item.id === trade.id ? updated : item))
              )
            }}
            onEdit={(trade) => setDraft({ ...trade })}
            onCopy={(trade) => {
              const url = bookmarkUrl(trade)
              if (!url)
                return setError(
                  'This link is invalid or no league is available. Open a valid search and use Update from current search.'
                )
              void navigator.clipboard
                .writeText(url)
                .catch(() => setError('Unable to access clipboard.'))
            }}
            onLocation={updateLocation}
            onMoveUp={moveUp}
            onDelete={setDeleting}
          />
          <button
            className="bt-button bt-register-trade"
            disabled={!trades.data || mutation.isPending}
            onClick={register}>
            Register Current Trade
          </button>
          {(trades.error || mutation.error) && (
            <p role="alert">Unable to load or update this folder.</p>
          )}
          {error && <p role="alert">{error}</p>}
          {draft && (
            <TradeEditorDialog
              trade={draft}
              saving={mutation.isPending}
              onChange={setDraft}
              onSave={() =>
                save(
                  items.some((item) => item.id === draft.id)
                    ? items.map((item) => (item.id === draft.id ? draft : item))
                    : [...items, draft],
                  () => setDraft(null)
                )
              }
              onClose={() => setDraft(null)}
            />
          )}
          {deleting && (
            <Dialog title="Delete trade" close={() => setDeleting(null)}>
              <p>Delete {deleting.title}?</p>
              <button
                className="bt-button"
                onClick={() =>
                  save(
                    items.filter((item) => item.id !== deleting.id),
                    () => setDeleting(null)
                  )
                }>
                Delete
              </button>
            </Dialog>
          )}
        </div>
      </Collapsible>
      {exported && (
        <Dialog title="Export folder" close={() => setExported(null)}>
          <textarea
            aria-label="Exported folder"
            readOnly
            value={exported}
            onFocus={(event) => event.target.select()}
          />
        </Dialog>
      )}
      {deleteFolder && (
        <Dialog title="Delete folder" close={() => setDeleteFolder(false)}>
          <p>Delete {folder.title} and all its trades?</p>
          <button
            className="bt-button"
            onClick={() => void onRemove().catch(() => setError('Unable to delete folder.'))}>
            Delete folder
          </button>
        </Dialog>
      )}
    </div>
  )
}
