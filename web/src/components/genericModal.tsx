import { Dialog,DialogTitle,DialogClose,DialogHeader,DialogFooter,DialogContent,DialogDescription } from './ui/dialog'
import { Button } from './ui/button';

interface GenericModalProps {
  isOpen: boolean;
  onClose?: () => void;
  title: string;
  description?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  showCloseButton?: boolean;
}

export default function GenericModal(
    {isOpen, onClose, title, description, children, footer, showCloseButton}: GenericModalProps
) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}  >
      <DialogContent showCloseButton={showCloseButton}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <div className="my-4">
          {children}
        </div>
        {footer && <DialogFooter>{footer}</DialogFooter>}
       
      </DialogContent>
    </Dialog>
  )
}
