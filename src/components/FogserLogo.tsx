export const FOGSER_ICON_DARK = '/assets/aistudio/image_1cf95705.png';
export const FOGSER_ICON_LIGHT = '/assets/aistudio/image_e5975418.png';

export function FogserLogo({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center justify-center shrink-0 overflow-hidden rounded-[22%] ${className}`}>
      <img
        src={FOGSER_ICON_DARK}
        alt="Fogser"
        className="w-full h-full object-cover hidden dark:block"
      />
      <img
        src={FOGSER_ICON_LIGHT}
        alt="Fogser"
        className="w-full h-full object-cover block dark:hidden"
      />
    </span>
  );
}
