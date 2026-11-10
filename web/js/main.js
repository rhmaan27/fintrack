//satu-satunya tempat objek nyata dibuat dan dirangka
import { App } from "./app/App.js";
import { Router } from "./app/Router.js";
import { HomeView } from "./views/HomeView.js";
import { PlaceholderView } from "./views/PlaceholderView.js";

//data contoh sementara diganti HomePresenter saat core/ siap
const SAMPLE_HOME = {
  balance: 300000,
  daily_allowance: 30000,
  forecast_text: "6 sampai 7 hari",
  forecast_note: "Dihitung dari median dan rata-rata 7 hari terakhir. Uang masuk 10 hari lagi.",
  unallocated_today: 150000,
  today: [
    {
      code: "#128",
      total: 300000,
      items: [
        { code: "#128.1", name: "Makan", amount: 50000 },
        { code: "#128.2", name: "Bensin", amount: 100000 },
      ],
    },
  ],
};

// buat variabel untuk komponen
const main_app = document.querySelector("#main_app");
const nav_menu = document.querySelector("nav");

const routes = new Map([
  ["beranda", () => new HomeView({ view_model: SAMPLE_HOME })],
  ["riwayat", () => new PlaceholderView({ title: "Riwayat" })],
  ["pengaturan", () => new PlaceholderView({ title: "Pengaturan" })],
]);

const app = new App({
  root: main_app,
  navigation: nav_menu,
  router: new Router(window),
  routes,
});
app.start();