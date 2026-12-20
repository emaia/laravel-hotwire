import { Application } from "@hotwired/stimulus";
import Modal from "../../../resources/js/controllers/modal_controller.js";
import Sheet from "../../../resources/js/controllers/sheet_controller.js";
import Popover from "../../../resources/js/controllers/popover_controller.js";
import Dropdown from "../../../resources/js/controllers/dropdown_controller.js";
import AlertDialog from "../../../resources/js/controllers/alert_dialog_controller.js";
import { installCommands } from "../../../resources/js/controllers/_commands.js";

installCommands(document);
window.app = Application.start();
window.app.register("modal", Modal);
window.app.register("sheet", Sheet);
window.app.register("popover", Popover);
window.app.register("dropdown", Dropdown);
window.app.register("alert-dialog", AlertDialog);
