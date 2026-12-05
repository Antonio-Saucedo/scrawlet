// Opens a confirmation dialog and returns true only when the user clicked the confirm option.
export function getConfirmation(dialog) {
    return new Promise((resolve) => {
        dialog.returnValue = "";
        const handleClose = () => resolve(dialog.returnValue === "confirm");
        dialog.addEventListener("close", handleClose, {once: true});
        dialog.showModal();
    });
}
