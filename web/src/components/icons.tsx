/* Le réticule est la signature d'Angle mort : il marque chaque clic. */

export function Logo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 132 132" aria-hidden="true">
      <circle cx="66" cy="66" r="44" fill="none" stroke="currentColor" strokeWidth="10" />
      <circle cx="66" cy="66" r="12" fill="currentColor" />
      <path d="M66 0v38M66 94v38M0 66h38M94 66h38" stroke="currentColor" strokeWidth="10" />
    </svg>
  );
}

export function Reticle({ size = 20, fill = "#FFFFFF" }: { size?: number; fill?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="18" r="9" fill={fill} stroke="#121212" strokeWidth="3" />
      <path d="M18 1v10M18 25v10M1 18h10M25 18h10" stroke="#121212" strokeWidth="3" />
    </svg>
  );
}

export function Lock({ size = 10 }: { size?: number }) {
  return (
    <svg width={size} height={size * 1.2} viewBox="0 0 11 12" aria-hidden="true">
      <rect x="1" y="5" width="9" height="6.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M3 5V3.5a2.5 2.5 0 0 1 5 0V5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
