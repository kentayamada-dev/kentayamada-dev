import { localeCookie } from "@/i18n.ts";

const items = document.querySelectorAll<HTMLElement>("[data-menu=locale] [role=menuitemradio]");

// 選んだ言語を、次に / を開いたときにも使えるよう覚えさせる
for (const item of items) {
  item.addEventListener("click", (clicked): void => {
    // Cookie Store API の set は書き終わるのを待たずに戻り、リンクで移る前に書き終わるとは限らないため、同期で書ける document.cookie に書く
    // https://github.com/whatwg/cookiestore/blob/0e66a617ac53406af1c72700a1c712cfcb0ab2ad/index.bs?plain=1#L661-L674
    // oxlint-disable-next-line unicorn/no-document-cookie
    document.cookie = [
      `${localeCookie}=${item.lang}`,
      // 省くと、/ja/ で書いた Cookie のパスが /ja になり、/ のリクエストに送られないため
      // https://github.com/httpwg/http-extensions/blob/1623fd3a2b34624d1255c30033b502040e0efdb4/draft-ietf-httpbis-rfc6265bis.md?plain=1#L1093-L1106
      "Path=/",
      // 名前に __Host- の接頭辞があると、ブラウザは Secure のない Cookie を保存しないため
      // https://github.com/httpwg/http-extensions/blob/1623fd3a2b34624d1255c30033b502040e0efdb4/draft-ietf-httpbis-rfc6265bis.md?plain=1#L1821-L1830
      "Secure",
      // 7 日。Safari は document.cookie で書いた Cookie の期限を 7 日に縮めるため、ブラウザによって覚える期間が変わらないよう、ほかのブラウザもそろえる
      // https://webkit.org/blog/8613/intelligent-tracking-prevention-2-1/
      "Max-Age=604800",
      // Strict にすると、ほかのサイトのリンクから / を開いたときに送られず、選んだ言語で開かないため
      // https://github.com/httpwg/http-extensions/blob/1623fd3a2b34624d1255c30033b502040e0efdb4/draft-ietf-httpbis-rfc6265bis.md?plain=1#L1562-L1575
      "SameSite=Lax",
    ].join("; ");
    // いまの言語を選んだときは、同じページを読み込み直さず、メニューを閉じるだけにする
    if (item.ariaChecked === "true") {
      clicked.preventDefault();
    }
  });
}
