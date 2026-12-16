import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const styles = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding font-semibold whitespace-nowrap transition-colors duration-150 outline-none select-none focus-visible:ring-3 focus-visible:ring-orange/40 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-[#9C3F08]",
        dark: "bg-night text-white hover:bg-night-2",
        outline: "border-input bg-white text-night hover:border-night/50 hover:bg-surface aria-expanded:bg-surface",
        accent: "border-orange-deep bg-white text-orange-deep hover:bg-orange-tint",
        success: "bg-leaf-deep text-white hover:bg-[#31550A]",
        ghost: "text-night hover:bg-surface aria-expanded:bg-surface",
        destructive: "border-bad/40 bg-white text-bad hover:bg-bad-tint",
        link: "text-orange-deep underline decoration-orange/50 underline-offset-4 hover:decoration-current",
      },
      size: {
        default: "h-11 gap-2 px-4 text-[.9375rem]",
        sm: "h-9 gap-1.5 px-3 text-sm",
        lg: "h-12 gap-2.5 px-6 text-base",
        icon: "size-11",
        "icon-sm": "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

/** Les variantes passent par cn : utilisables telles quelles sur un <Link>. */
const buttonVariants = ({ className, ...v }: VariantProps<typeof styles> & { className?: string } = {}) => cn(styles(v), className)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof styles>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={typeof className === "function" ? className : buttonVariants({ variant, size, className })}
      {...props}
    />
  )
}

export { Button, buttonVariants }
