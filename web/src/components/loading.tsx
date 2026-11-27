export function Loading({ label = "খাতা খোলা হচ্ছে…" }: { label?: string }) {
  return (
    <p role="status" className="px-4 py-16 text-center text-muted">
      {label}
    </p>
  );
}
