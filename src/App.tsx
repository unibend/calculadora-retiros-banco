import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AlertCircle, Check, ChevronDown, Copy, X } from 'lucide-react';
import { OfflineBanner } from './components/OfflineBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import {
  calculateWithdrawal,
  formatCentsDisplay,
  type WithdrawalErrorCode,
} from './lib/withdrawalCalculator';

const ERROR_MESSAGES: Record<WithdrawalErrorCode, string> = {
  invalid_number: 'Por favor, ingrese un número válido.',
  negative_number: 'Por favor, ingrese un número válido no negativo.',
  insufficient_balance:
    'Saldo insuficiente para realizar un retiro (comisión mínima: 14.00 Bs.).',
};

export default function App() {
  const [rawInput, setRawInput] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [showDetails, setShowDetails] = useState<boolean>(false);

  const inputId = useId();
  const detailsId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const copyTimerRef = useRef<number | null>(null);

  const outcome = useMemo(() => calculateWithdrawal(rawInput), [rawInput]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyTransfer = async () => {
    if (outcome.status !== 'ok') return;
    const textToCopy = outcome.data.transferPlain;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(textToCopy);
      } else {
        const temp = document.createElement('textarea');
        temp.value = textToCopy;
        temp.setAttribute('readonly', '');
        temp.className = 'sr-only';
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
      }
      setCopied(true);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      // Clipboard blocked silently
    }
  };

  const handleClearInput = () => {
    setRawInput('');
    setCopied(false);
    inputRef.current?.focus();
  };

  const resultData = outcome.status === 'ok' ? outcome.data : null;
  const hasError = outcome.status === 'error';

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="sticky top-0 z-30 border-b divider-hairline bg-[var(--bg-canvas)]/90 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <span className="text-base sm:text-lg font-semibold tracking-tight whitespace-nowrap shrink-0">
            Calculadora de Retiro
          </span>
          <PWAInstallButton />
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-12 flex flex-col justify-center">
        <section className="surface-card rounded-2xl p-5 sm:p-7">
          <div className="mb-5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-balance">
              Calcula tu retiro exacto
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)]">
              Comisión 0.30% · Mínimo 14.00 Bs.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              inputRef.current?.blur();
            }}
            noValidate
          >
            {/* Input box and Result side by side */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 items-stretch">
              {/* Input Panel */}
              <div className="flex flex-col">
                <label
                  htmlFor={inputId}
                  className="block text-xs font-medium text-[var(--text-secondary)] mb-2"
                >
                  Saldo total disponible
                </label>
                <div
                  className={`input-shell rounded-xl flex items-center px-3.5 sm:px-4 min-h-[76px] flex-1 ${
                    hasError ? 'input-shell-error' : ''
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="text-base font-semibold text-[var(--text-muted)] mr-2.5 select-none shrink-0"
                  >
                    Bs.
                  </span>
                  <input
                    ref={inputRef}
                    id={inputId}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="0.00"
                    value={rawInput}
                    onChange={(e) => {
                      setRawInput(e.target.value);
                      setCopied(false);
                    }}
                    aria-invalid={hasError}
                    aria-describedby={hasError ? `${inputId}-error` : undefined}
                    className="w-full min-w-0 bg-transparent text-2xl sm:text-3xl font-semibold font-num text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/50 focus:outline-none"
                  />
                  {rawInput.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearInput}
                      aria-label="Limpiar monto"
                      className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
                    >
                      <X className="w-[18px] h-[18px]" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Result Panel: Amount to send spanning entire horizontal space */}
              <div className="flex flex-col">
                <span className="block text-xs font-medium text-[var(--text-secondary)] mb-2">
                  Monto a enviar
                </span>
                <div className="surface-subtle rounded-xl px-4 py-3.5 min-h-[76px] flex-1 w-full flex items-center">
                  {resultData ? (
                    <div className="w-full flex items-baseline justify-between gap-2">
                      <span className="text-2xl sm:text-3xl font-bold font-num tracking-tight text-[var(--accent-text)] break-all">
                        {formatCentsDisplay(resultData.transferCents)}
                      </span>
                      <span className="text-base font-semibold text-[var(--text-muted)] shrink-0">
                        Bs.
                      </span>
                    </div>
                  ) : hasError ? (
                    <div
                      id={`${inputId}-error`}
                      role="alert"
                      className="w-full flex items-start gap-2 text-xs sm:text-sm text-[var(--danger-text)] leading-snug"
                    >
                      <AlertCircle
                        className="w-4 h-4 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{ERROR_MESSAGES[outcome.code]}</span>
                    </div>
                  ) : (
                    <span className="text-sm text-[var(--text-muted)]">
                      Ingresa un saldo para calcular
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Copy button below */}
            <button
              type="button"
              disabled={!resultData}
              onClick={handleCopyTransfer}
              className="mt-4 w-full min-h-[48px] px-5 rounded-xl btn-primary text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>Copiar monto</span>
                </>
              )}
            </button>
          </form>

          {/* Collapsible technical info behind "Ver más" */}
          <div className="mt-5 pt-4 border-t divider-hairline">
            <button
              type="button"
              aria-expanded={showDetails}
              aria-controls={detailsId}
              onClick={() => setShowDetails((prev) => !prev)}
              className="w-full min-h-[44px] px-1 flex items-center justify-between gap-3 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <span>Ver más</span>
              <ChevronDown
                data-open={showDetails}
                className="w-[18px] h-[18px] chevron-icon shrink-0"
                aria-hidden="true"
              />
            </button>

            {showDetails && (
              <div id={detailsId} className="pt-3">
                {resultData ? (
                  <>
                    <dl className="divide-y divide-[var(--border-hairline)]">
                      <div className="py-3 flex items-center justify-between gap-4">
                        <dt className="text-sm text-[var(--text-secondary)]">
                          {resultData.feeType === 'minimum'
                            ? 'Comisión (mínima)'
                            : 'Comisión (0.30%)'}
                        </dt>
                        <dd className="text-sm font-medium font-num text-[var(--text-primary)] whitespace-nowrap">
                          {formatCentsDisplay(resultData.feeCents)} Bs.
                        </dd>
                      </div>

                      <div className="py-3 flex items-center justify-between gap-4">
                        <dt className="text-sm text-[var(--text-secondary)]">
                          Total descontado
                        </dt>
                        <dd className="text-sm font-medium font-num text-[var(--text-primary)] whitespace-nowrap">
                          {formatCentsDisplay(resultData.totalDeductedCents)}{' '}
                          Bs.
                        </dd>
                      </div>

                      <div className="py-3 flex items-center justify-between gap-4">
                        <dt className="text-sm text-[var(--text-secondary)]">
                          Saldo restante en la cuenta
                        </dt>
                        <dd className="text-sm font-medium font-num text-[var(--text-muted)] whitespace-nowrap">
                          {formatCentsDisplay(resultData.remainingCents)} Bs.
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-3 pt-3 border-t divider-hairline">
                      <svg
                        viewBox="0 0 100 3"
                        preserveAspectRatio="none"
                        className="w-full h-2 rounded-full overflow-hidden block bg-[var(--bg-subtle)]"
                        aria-hidden="true"
                      >
                        <rect
                          x="0"
                          y="0"
                          width={resultData.transferPercentWidth}
                          height="3"
                          fill="var(--accent-solid)"
                        />
                        <rect
                          x={resultData.transferPercentWidth}
                          y="0"
                          width={resultData.feePercentWidth}
                          height="3"
                          fill="var(--border-strong)"
                        />
                      </svg>
                      <div className="mt-2 flex items-center justify-between text-xs text-[var(--text-muted)] font-num">
                        <span>
                          Envío: {resultData.transferPercentWidth.toFixed(2)}%
                        </span>
                        <span>
                          Comisión: {resultData.feePercentWidth.toFixed(2)}%
                        </span>
                      </div>
                    </div>
                  </>
                ) : null}

                <p className="mt-3 pt-3 border-t divider-hairline text-xs leading-relaxed text-[var(--text-muted)]">
                  Se aplica la comisión mínima de 14.00 Bs. hasta 4,680.66 Bs.;
                  montos superiores calculan 0.30% sobre el monto enviado. Puedes
                  usar punto o coma para decimales.
                </p>
              </div>
            )}
          </div>
          <OfflineBanner />
        </section>
      </main>
    </div>
  );
}
