import React, { useRef, useState } from "react"
import Avatar from "@/shared/components/ui/Avatar"
import Checkbox from "@/shared/components/ui/inputs/Checkbox"
import SearchInput from "@/shared/components/ui/inputs/SearchInput"
import EmptyState from "@/shared/components/ui/indicators/EmptyState"

const LearnerRow = ({ person, checked, disabled, busy, onChange, suffix }) => (
  <li
    className={`relative flex h-[72px] items-center gap-1 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-cath-red-700 ${
      disabled ? "" : "hover:bg-itemHover active:bg-itemActiveHover"
    }`}
  >
    <Checkbox
      withWrapper
      showWrapperHover={false}
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      className={disabled ? undefined : "after:absolute after:inset-0"}
      aria-label={
        suffix ? `${person.name} · ${suffix}` : person.name || person.email
      }
      aria-busy={busy || undefined}
    />
    <div className="flex min-w-0 items-center gap-4">
      <Avatar name={person.name} size={40} src={person.avatarImageUrl} />
      <div className="min-w-0">
        <p className="truncate text-base font-semibold text-[#111827] dark:text-white">
          {person.name}
          {suffix && (
            <span className="font-normal text-secondary"> · {suffix}</span>
          )}
        </p>
        <p className="truncate text-sm text-secondary">{person.email}</p>
      </div>
    </div>
  </li>
)

const LearnerSection = ({
  learners,
  onAddLearner,
  onRemoveLearner,
  friendsList = [],
  showNoFriends = false,
  disabled = false,
  t,
}) => {
  const tc = t.billing.checkoutClass
  const [emailInput, setEmailInput] = useState("")
  const [pendingEmail, setPendingEmail] = useState("")
  const [error, setError] = useState("")
  const pending = useRef(false)

  const payer = learners.find((learner) => learner.isPayer)
  const learnersById = new Map(
    learners.map((learner) => [String(learner.id), learner]),
  )
  const participants = new Map()
  for (const friend of friendsList) {
    const id = friend.accountId ?? friend.id
    if (id == null || !friend.email || learnersById.get(String(id))?.isPayer)
      continue
    participants.set(String(id), {
      id,
      name: friend.fullName || friend.name || friend.username || friend.email,
      email: friend.email,
      avatarImageUrl: friend.avatarImageUrl,
    })
  }
  for (const learner of learners) {
    if (!learner.isPayer && !participants.has(String(learner.id))) {
      participants.set(String(learner.id), learner)
    }
  }

  const addLearner = async (rawEmail, clearSearch = false) => {
    const email = rawEmail.trim()
    if (!email || pending.current || disabled) return

    pending.current = true
    setPendingEmail(email)
    setError("")
    try {
      const result = await onAddLearner(email)
      if (result?.success) {
        if (clearSearch) setEmailInput("")
      } else {
        setError(result?.message || tc.addLearnerError)
      }
    } catch {
      setError(tc.addLearnerError)
    } finally {
      pending.current = false
      setPendingEmail("")
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <SearchInput
        aria-label={tc.emailPlaceholder}
        placeholder={tc.emailPlaceholder}
        searchLabel={tc.addLearner}
        value={emailInput}
        isLoading={Boolean(pendingEmail)}
        disabled={disabled || Boolean(pendingEmail)}
        onChange={setEmailInput}
        onSearch={() => addLearner(emailInput, true)}
      />
      {error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
      <ul aria-label={tc.totalLearners}>
        {payer && (
          <LearnerRow
            person={payer}
            checked
            disabled
            suffix={`${t.you} ${tc.payer}`}
          />
        )}
        {participants.size > 0 && (
          <li className="max-h-[360px] overflow-y-auto">
            <ul>
              {[...participants].map(([id, person]) => {
                const enrolledLearner = learnersById.get(id)
                return (
                  <LearnerRow
                    key={id}
                    person={person}
                    checked={Boolean(enrolledLearner)}
                    disabled={disabled || Boolean(pendingEmail)}
                    busy={pendingEmail === person.email}
                    onChange={() => {
                      if (pending.current || disabled) return
                      if (enrolledLearner) {
                        setError("")
                        onRemoveLearner(enrolledLearner.id)
                      } else {
                        addLearner(person.email)
                      }
                    }}
                  />
                )
              })}
            </ul>
          </li>
        )}
      </ul>
      {showNoFriends && (
        <EmptyState
          className="p-4"
          message={tc.noFriends}
          description={tc.noFriendsDescription}
        />
      )}
    </section>
  )
}

export default LearnerSection
