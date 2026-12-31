import Image from "next/image";
import styles from "./turntable.module.css";

type TurntableProps = {
  playing?: boolean;
  side?: "A" | "B";
  title?: string;
  recipient?: string;
  pattern?: React.ReactNode;
  paper?: string;
  className?: string;
};

// The three Blender passes share an orthographic lens. Only the platter
// rotates. The stylus swings around the bearing on the stationary chassis.
export function Turntable({ playing = false, side = "A", title, recipient, pattern, paper, className = "" }: TurntableProps) {
  return (
    <span className={`${styles.player} ${className}`} data-playing={playing} aria-hidden="true">
      <Image src="/mixtape/player.webp" alt="" width={896} height={896} draggable={false} unoptimized />
      <span className={styles.record}>
        <Image src="/mixtape/vinyl.webp" alt="" width={704} height={704} draggable={false} unoptimized />
        <span className={styles.label} style={{ backgroundColor: paper }}>
          {pattern}
          <span className={styles.print}>
            <strong>{title?.trim() || "pairfect"}</strong>
            <span>{recipient?.trim() ? `For ${recipient}` : `Side ${side}`}</span>
          </span>
        </span>
      </span>
      <Image className={styles.arm} src="/mixtape/arm.webp" alt="" width={800} height={800} draggable={false} unoptimized />
    </span>
  );
}
