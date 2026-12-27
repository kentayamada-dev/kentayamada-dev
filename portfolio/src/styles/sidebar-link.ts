export const styles = {
  icon: "text-muted",
  // フォーカスの枠は、外側に描くと、スクロールを指定したドロワーの縁で切れるため、内側に描く
  link: `
    flex items-center gap-2 rounded-md p-2
    hover:bg-hover
    focus-visible:-outline-offset-2
    aria-[current=page]:bg-hover aria-[current=page]:font-semibold
  `,
};
