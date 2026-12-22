/** The dev badges sit on the send button in every frame: hidden here. Errors still reach the console. */
export default function ChatPreviewLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style>{"nextjs-portal, .tsqd-parent-container { display: none !important; }"}</style>
      {children}
    </>
  );
}
