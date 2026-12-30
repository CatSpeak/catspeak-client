import { Users } from "lucide-react"

const avatarColor = {
  blue: "bg-sky-400",
  pink: "bg-pink-400",
}

function PlayerRow({ player, copy, onSelect }) {
  const canOpenProfile = !player.mine && Number.isSafeInteger(player.accountId) && player.accountId > 0
  const dotClass = avatarColor[player.avatar] ?? "bg-slate-400"
  const name = player.name || copy.you
  const inner = (
    <>
      <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${dotClass}`} />
      <span className="min-w-0 flex-1 truncate text-left font-medium">
        <bdi>{name}</bdi>
      </span>
      {player.mine && (
        <span className="shrink-0 rounded-md bg-[#0f766e] px-1.5 py-0.5 text-[11px] font-semibold text-white">
          {copy.you}
        </span>
      )}
      {player.away && (
        <span className="shrink-0 rounded-md bg-[#343b5c] px-1.5 py-0.5 text-[11px] font-medium text-[#e6ebff]">
          {copy.away}
        </span>
      )}
      {!player.inRoom && copy[player.scene] && (
        <span className="max-w-28 shrink-0 truncate rounded-md bg-[#2a304d] px-1.5 py-0.5 text-[11px] font-medium text-[#d6dcf2]">
          {copy[player.scene]}
        </span>
      )}
    </>
  )
  return (
    <li>
      {canOpenProfile ? (
        <button
          type="button"
          title={copy.viewProfile(name)}
          onClick={() => onSelect({ accountId: player.accountId, name })}
          className="flex min-h-10 w-full items-center gap-2.5 rounded-xl border border-[#c4d0ff24] bg-[#1f2338] px-3 py-1.5 text-sm text-[#f8fafc] transition-colors hover:border-[#c4d0ff57] hover:bg-[#2a304d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ffd27d]"
        >
          {inner}
        </button>
      ) : (
        <div className="flex min-h-10 w-full items-center gap-2.5 rounded-xl border border-[#c4d0ff1f] bg-[#1f2338] px-3 py-1.5 text-sm text-[#f8fafc]">
          {inner}
        </div>
      )}
    </li>
  )
}

export default function RoomPlayers({ players, scene, roomName, avatar, copy, onSelect, hideHeader = false }) {
  const list = players.length ? players : [
    { id: "local", name: copy.you, scene, inRoom: true, avatar, accountId: 0, mine: true, away: false },
  ]
  const here = list.filter(player => player.inRoom !== false)
  const elsewhere = list.filter(player => player.inRoom === false)

  return (
    <section aria-label={`${copy.players} (${list.length})`} className="flex min-h-0 flex-col gap-3">
      {!hideHeader && (
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.04em] text-[#e2e6f5]">
          <Users size={15} className="text-[#ffd27d]" aria-hidden="true" />
          <h3>{copy.players}</h3>
          <span className="ml-auto rounded-full bg-[#2a304d] px-2 py-0.5 text-xs font-bold text-[#ffd27d]">
            {list.length}
          </span>
        </div>
      )}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain pr-0.5 [scrollbar-width:thin] [scrollbar-color:#5b648f_transparent]">
        <div>
          <p className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#b8c2e0]">
            <span>{copy.inThisRoom} · {roomName}</span>
            <span className="font-semibold text-[#e2e6f5]">{here.length}</span>
          </p>
          <ul className="grid gap-1.5">
            {here.map(player => (
              <PlayerRow key={player.id} player={player} copy={copy} onSelect={onSelect} />
            ))}
          </ul>
        </div>
        {elsewhere.length > 0 && (
          <div>
            <p className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#b8c2e0]">
              <span>{copy.otherRooms}</span>
              <span className="font-semibold text-[#e2e6f5]">{elsewhere.length}</span>
            </p>
            <ul className="grid gap-1.5">
              {elsewhere.map(player => (
                <PlayerRow key={player.id} player={player} copy={copy} onSelect={onSelect} />
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
