import "@hotwired/turbo";
import { Application } from "@hotwired/stimulus";
import StartVisible from "../../../resources/js/controllers/start_visible_controller.js";
import Chart from "../../../resources/js/controllers/chart_controller.js";

window.app = Application.start();
window.app.register("start-visible", StartVisible);
window.chartConnects = 0;
window.app.register("chart", class extends Chart {
    connect() {
        window.chartConnects++;
        super.connect();
    }
});
