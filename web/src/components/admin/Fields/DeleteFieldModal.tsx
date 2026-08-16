import  { Button } from "../../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../ui/dialog";



  

export function DeleteFieldModal ( {open,cancel,confirm,fielID,field_name}:
    {
    open:boolean,
    cancel:()=>void,
    confirm:()=>void,
    fielID:string,
    field_name:string
    }
 ){
    return(
        <Dialog
        open={open}
        onClose={cancel}
        >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle
          
            >Delete Field</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the field "{field_name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

{/* 
         <div>

            TODO : CHECK IF THIS FIELD IS IN USE IN ANY FORM BEFORE ALLOWING DELETION
         </div> */}



          <DialogFooter>
            <Button
              variant="ghost"
              onClick={cancel}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirm}
              className="cursor-pointer"
            >
              Delete Field
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
}   