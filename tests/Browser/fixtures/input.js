import { Application } from "@hotwired/stimulus";
import ClearInputController from "../../../resources/js/controllers/clear_input_controller.js";
import CopyToClipboardController from "../../../resources/js/controllers/copy_to_clipboard_controller.js";
import TooltipController from "../../../resources/js/controllers/tooltip_controller.js";
import AutoSubmitController from "../../../resources/js/controllers/auto_submit_controller.js";
import ModalController from "../../../resources/js/controllers/modal_controller.js";
import DropdownController from "../../../resources/js/controllers/dropdown_controller.js";
import MultiSelectController from "../../../resources/js/controllers/multi_select_controller.js";
import DrawerController from "../../../resources/js/controllers/drawer_controller.js";
import AlertDialogController from "../../../resources/js/controllers/alert_dialog_controller.js";
import SidebarController from "../../../resources/js/controllers/sidebar_controller.js";
import { installSnapshotNormalization } from "../../../resources/js/controllers/_snapshot.js";

installSnapshotNormalization(document);
window.app = Application.start();
for (const [name, controller] of Object.entries({
    "clear-input": ClearInputController,
    "copy-to-clipboard": CopyToClipboardController,
    tooltip: TooltipController,
    "auto-submit": AutoSubmitController,
    modal: ModalController,
    dropdown: DropdownController,
    "multi-select": MultiSelectController,
    drawer: DrawerController,
    "alert-dialog": AlertDialogController,
    sidebar: SidebarController,
}))
    window.app.register(name, controller);

window.submissions = [];
document.querySelector("#filters").addEventListener("submit", (event) => {
    event.preventDefault();
    window.submissions.push(new FormData(event.target).get("q"));
});
