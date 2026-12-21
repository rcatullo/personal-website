import { GradientHoverText } from "./ui/ui_gradient_hover_text";

export function ArrowIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M2.07102 11.3494L0.963068 10.2415L9.2017 1.98864H2.83807L2.85227 0.454545H11.8438V9.46023H10.2955L10.3097 3.09659L2.07102 11.3494Z" fill="currentColor" />
    </svg>
  );
}

export default function Footer() {
  return (
    <footer className="mb-16">
      <ul className="font-sm mt-8 flex flex-col space-x-0 space-y-2 text-muted md:flex-row md:space-x-4 md:space-y-0 dark:text-soft-on-dark">
        <li>
          <a className="flex items-center" rel="noopener noreferrer" target="_blank" href="https://github.com/rcatullo">
            <ArrowIcon />
            <GradientHoverText wrapperClassName="relative ml-2 h-7" plainClassName="relative">github</GradientHoverText>
          </a>
        </li>
      </ul>
      <p className="mt-8 text-muted dark:text-soft-on-dark">
        © {new Date().getFullYear()} MIT Licensed
      </p>
    </footer>
  );
}
