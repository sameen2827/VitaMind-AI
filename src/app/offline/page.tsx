export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main id="main-content" className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center p-8">
      <h1 className="text-3xl font-bold">You&apos;re offline</h1>
      <p className="mt-3 text-muted-foreground">
        Public pages will return when your connection is restored. Private wellness data is not
        cached on this device.
      </p>
    </main>
  );
}
