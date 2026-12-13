import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  MAX_MESSAGE_LENGTH,
  chooseProvider,
  maskPersonalData,
  providerLabel,
  runChatTurn,
  welcomeMessage,
  type ChatMessage,
  type ProposalCard,
} from '../ai'
import { useStudioStore } from '../app/studioStore'
import { usePageTitle } from '../app/usePageTitle'
import { countLabel, countText } from '../ui/labels'

/** De AI van de chat: Gemini via de Worker als er een adres is ingesteld, anders de demo-AI. */
const provider = chooseProvider()

function VoorstelKaart({ card, onOpen }: { card: ProposalCard; onOpen: () => void }) {
  return (
    <div className="mt-3 rounded-control border border-accent bg-surface p-4">
      <p className="eyebrow">Voorstel</p>
      <p className="mt-1 font-bold">
        {card.model_name}, {countText(card.count)}
      </p>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted">Nachthok</dt>
        <dd>{card.coop}</dd>
        <dt className="text-muted">Ren</dt>
        <dd>{card.run}</dd>
        <dt className="text-muted">Indicatieprijs</dt>
        <dd className="font-semibold" data-testid="kaart-prijs">
          {card.price ?? `nog geen prijs. ${card.price_problem ?? ''}`}
        </dd>
        <dt className="text-muted">Meldingen</dt>
        <dd>
          {card.blocking > 0 ? countLabel(card.blocking, 'blokkade', 'blokkades') : 'geen blokkade'}
          {card.warnings > 0 ? `, ${countLabel(card.warnings, 'waarschuwing', 'waarschuwingen')}` : ''}
        </dd>
      </dl>
      <p className="mt-2 text-xs text-muted">Prijs en maten komen uit de prijs- en regelmotor, niet uit de AI.</p>
      <button type="button" className="btn btn-primary mt-3" onClick={onOpen}>
        Open in de configurator
      </button>
    </div>
  )
}

function Bericht({ message, onOpen }: { message: ChatMessage; onOpen: (card: ProposalCard) => void }) {
  if (message.role === 'user') {
    return (
      <li className="flex justify-end">
        <div className="max-w-[85%] rounded-card rounded-br-sm bg-accent px-4 py-3 text-on-accent">
          <p className="sr-only">Jij:</p>
          <p className="whitespace-pre-line">{message.text}</p>
        </div>
      </li>
    )
  }
  return (
    <li className="flex">
      <div className="max-w-[92%] rounded-card rounded-bl-sm border border-line bg-surface px-4 py-3">
        <p className="mb-1">
          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent-strong">
            {providerLabel(message.provider)}
          </span>
          <span className="sr-only">: </span>
        </p>
        <div className="space-y-2">
          {message.text.split('\n\n').map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        {message.card ? <VoorstelKaart card={message.card} onOpen={() => onOpen(message.card!)} /> : null}
        {message.blocked ? (
          <p className="mt-2 text-xs font-semibold text-block">Tegengehouden door de controle op getallen.</p>
        ) : message.check && message.check.checked > 0 ? (
          <p className="mt-2 text-xs text-muted">
            Controle op getallen:{' '}
            {message.check.checked === 1 ? 'het getal komt' : `alle ${message.check.checked} getallen komen`} uit de
            prijs- of regelmotor of uit jouw bericht.
          </p>
        ) : null}
        {message.tools && message.tools.length > 0 ? (
          <details className="mt-1 text-xs text-muted">
            <summary className="cursor-pointer">Gebruikte tools</summary>
            <p className="mt-1 font-mono">{message.tools.join(', ')}</p>
          </details>
        ) : null}
      </div>
    </li>
  )
}

export function AdviesPage() {
  usePageTitle('Advies')
  const navigate = useNavigate()
  const location = useLocation()
  const chat = useStudioStore((s) => s.chat)
  const welfareSet = useStudioStore((s) => s.welfareSet)
  const setChat = useStudioStore((s) => s.setChat)
  const resetChat = useStudioStore((s) => s.resetChat)
  const setDesign = useStudioStore((s) => s.setDesign)
  const log = useStudioStore((s) => s.log)
  const [welkom] = useState(() => welcomeMessage(provider))
  const [tekst, setTekst] = useState('')
  const [bezig, setBezig] = useState(false)
  /** Het bericht dat net is verstuurd, zolang het antwoord nog niet binnen is. Al afgeschermd. */
  const [wachtend, setWachtend] = useState<string | null>(null)
  const eindeRef = useRef<HTMLDivElement>(null)
  const vraagVerstuurd = useRef(false)

  const messages = chat.messages.length > 0 ? chat.messages : [welkom]
  const laatste = messages.at(-1)

  useEffect(() => {
    if (chat.messages.length > 0 || wachtend) eindeRef.current?.scrollIntoView?.({ block: 'end' })
  }, [chat.messages.length, wachtend])

  async function verstuur(bericht: string) {
    if (!bericht.trim() || bezig) return
    setBezig(true)
    setWachtend(maskPersonalData(bericht.trim()).text)
    const result = await runChatTurn(provider, { message: bericht, history: messages, session: chat.session, welfareSet })
    setChat([...messages, result.user, result.assistant], result.session)
    if (result.assistant.blocked) {
      log({
        actor: 'systeem',
        action: 'AI-antwoord tegengehouden',
        ref: null,
        detail: result.assistant.check?.problems.map((p) => p.found).join(', ') ?? '',
      })
    }
    if (result.assistant.escalated) {
      log({ actor: 'ai', action: 'doorverwezen naar een medewerker', ref: null, detail: 'Via de advies-chat. In de demo wordt niets verstuurd.' })
    }
    setWachtend(null)
    setTekst('')
    setBezig(false)
  }

  // De knop "Vraag de AI" in de configurator stuurt een vaste vraag mee. Die gaat één keer weg, ook na verversen niet opnieuw.
  useEffect(() => {
    const vraag = (location.state as { vraag?: unknown } | null)?.vraag
    if (typeof vraag !== 'string' || vraagVerstuurd.current) return
    vraagVerstuurd.current = true
    navigate(location.pathname, { replace: true, state: null })
    void verstuur(vraag)
    // Alleen bij het openen van de pagina.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void verstuur(tekst)
  }

  function openInConfigurator(card: ProposalCard) {
    setDesign(structuredClone(card.config), 'chat')
    log({ actor: 'klant', action: 'voorstel uit de chat geopend', ref: null, detail: `${card.model_name}, ${countText(card.count)}` })
    navigate('/samenstellen?stap=7')
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-3">
        <p className="eyebrow">Klant</p>
        <h1 className="text-3xl font-bold">Advies</h1>
        <div className="rounded-card border border-accent bg-accent-soft p-4">
          <p className="font-semibold">Je praat met een AI-assistent. Een medewerker controleert je offerte.</p>
          <p className="mt-1 text-sm">
            {provider.id === 'gemini'
              ? 'De assistent is Gemini, een taalmodel van Google. Lukt dat niet, dan antwoordt de AI-demo. '
              : 'In deze demo is dat de AI-demo: vaste antwoorden, zonder echt taalmodel. '}
            Elk bedrag en elke maat komt uit de prijs- of regelmotor. Vul geen persoonsgegevens in.
          </p>
        </div>
      </header>

      <div role="log" aria-live="polite" aria-label="Gesprek met de assistent">
        <ol className="space-y-4">
          {messages.map((m) => (
            <Bericht key={m.id} message={m} onOpen={openInConfigurator} />
          ))}
          {wachtend ? (
            <>
              <li className="flex justify-end">
                <div className="max-w-[85%] rounded-card rounded-br-sm bg-accent px-4 py-3 text-on-accent">
                  <p className="sr-only">Jij:</p>
                  <p className="whitespace-pre-line">{wachtend}</p>
                </div>
              </li>
              <li className="flex" data-testid="wachtend">
                <p className="text-sm text-muted">De assistent denkt na...</p>
              </li>
            </>
          ) : null}
        </ol>
      </div>
      <div ref={eindeRef} />

      {laatste?.role === 'assistant' && laatste.quickReplies && laatste.quickReplies.length > 0 ? (
        <div className="flex flex-wrap gap-2" aria-label="Snelle antwoorden" role="group">
          {laatste.quickReplies.map((q) => (
            <button key={q} type="button" className="btn" disabled={bezig} onClick={() => void verstuur(q)}>
              {q}
            </button>
          ))}
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="card space-y-2">
        <label htmlFor="chat-invoer" className="font-semibold">
          Je bericht
        </label>
        <div className="flex gap-2">
          <input
            id="chat-invoer"
            type="text"
            value={tekst}
            maxLength={MAX_MESSAGE_LENGTH}
            onChange={(e) => setTekst(e.target.value)}
            autoComplete="off"
            placeholder="Bijvoorbeeld: ik wil 3 kippen"
            className="min-h-11 min-w-0 flex-1 rounded-control border border-line bg-surface px-3"
          />
          <button type="submit" className="btn btn-primary" disabled={bezig || !tekst.trim()}>
            Verstuur
          </button>
        </div>
        <div className="flex justify-between gap-2 text-xs text-muted">
          <span>Maximaal {MAX_MESSAGE_LENGTH} tekens. E-mail, telefoon en postcode worden afgeschermd.</span>
          <button type="button" className="underline" onClick={resetChat}>
            Opnieuw beginnen
          </button>
        </div>
      </form>
    </div>
  )
}
