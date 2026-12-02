/** Where a wallet without an account lives, said on every screen that shows it. */
export function GuestNotice() {
  return (
    <p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text-soft">
      Esta carteira fica só neste navegador. Ela some se você limpar os dados e não aparece em outro
      aparelho. Para calcular, o site recebe seus lançamentos, mas não os grava no banco.
    </p>
  );
}
