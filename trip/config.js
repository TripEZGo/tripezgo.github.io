/* MapKit JS 的 token。**這裡的東西本來就是公開的**：JWT 限定網站的 origin。
 * 這個檔本來是公開連結頁 trip/ 的設定；公開連結已退休（CloudKit 那端的 API token 已刪），
 * 只剩 screens/ 的地圖示範與 tools/app-demos-capture-map.mjs 還在載它，所以只留 MapKit 的部分。 */
export const CONFIG = {
  /* MapKit JS 的 JWT：key TX7KT74NAS（team UGFKKJS5G7）簽的，origin 限 https://tripezgo.com
   * （www 會 301 到裸網域，頁面只在這裡跑）。**2027-09-26 到期**——到期前用同一把 key 重簽一次換掉。
   * 空字串＝沒有地圖：地圖 tab 只列清單，其他照常。 */
  mapkitToken: 'eyJhbGciOiJFUzI1NiIsImtpZCI6IlRYN0tUNzROQVMiLCJ0eXAiOiJKV1QifQ.eyJpc3MiOiJVR0ZLS0pTNUc3IiwiaWF0IjoxNzkwMzkyMTY0LCJleHAiOjE4MjE5MjgxNjQsIm9yaWdpbiI6Imh0dHBzOi8vdHJpcGV6Z28uY29tIn0.0wYLY4RlteghM1nSma0UwZBp_gBNWJH8LkCj4SnVjDlDgZ96w28sRemz4ojRSaGgeV5MlAhWH-evadfLAi2dYQ',
  /* 六個語言站各一張（origin 各自限定，同一把 key、同樣 2027-09-26 到期）。地圖頁先找 location.origin 這一張，找不到才用 mapkitToken。
   * 沒有這幾張時語言站的地圖段落只剩預覽圖（2026-12-14 使用者：官網嚴禁直接放圖片）。 */
  mapkitTokens: {
    'https://zh-tw.tripezgo.com': 'eyJhbGciOiJFUzI1NiIsImtpZCI6IlRYN0tUNzROQVMiLCJ0eXAiOiJKV1QifQ.eyJpc3MiOiJVR0ZLS0pTNUc3IiwiaWF0IjoxNzk3MTgzMjY4LCJleHAiOjE4MjE5MjgxNjQsIm9yaWdpbiI6Imh0dHBzOi8vemgtdHcudHJpcGV6Z28uY29tIn0.yE47eOloTWo8W4tIIf2cfSAVjCZBebISwy9Mq540CcssBR2JiuWFGEK-ZGiyT7DjObTJeknVJ-PtFy-sRm9RDw',
    'https://zh-hk.tripezgo.com': 'eyJhbGciOiJFUzI1NiIsImtpZCI6IlRYN0tUNzROQVMiLCJ0eXAiOiJKV1QifQ.eyJpc3MiOiJVR0ZLS0pTNUc3IiwiaWF0IjoxNzk4MDA5OTQxLCJleHAiOjE4MjE5MjgxNjQsIm9yaWdpbiI6Imh0dHBzOi8vemgtaGsudHJpcGV6Z28uY29tIn0.iqy-UQ_XTcR5PPmZTN3kMKLjAmcONejIHgARyGDBjaUTby1xpBn5hj5GaKfgwGFIdfXaatgzrzsaH7CHB4jYew',
    'https://en.tripezgo.com': 'eyJhbGciOiJFUzI1NiIsImtpZCI6IlRYN0tUNzROQVMiLCJ0eXAiOiJKV1QifQ.eyJpc3MiOiJVR0ZLS0pTNUc3IiwiaWF0IjoxNzk3MTgzMjY4LCJleHAiOjE4MjE5MjgxNjQsIm9yaWdpbiI6Imh0dHBzOi8vZW4udHJpcGV6Z28uY29tIn0.DikCegjcMeFris6_vyD1qU-nSkxcLGBhis7pT9ehAxtW4VjDZKWzVUsnA2O-M3FenTlcQ_4uwIc4qkZsV8kj3Q',
    'https://ja.tripezgo.com': 'eyJhbGciOiJFUzI1NiIsImtpZCI6IlRYN0tUNzROQVMiLCJ0eXAiOiJKV1QifQ.eyJpc3MiOiJVR0ZLS0pTNUc3IiwiaWF0IjoxNzk3MTgzMjY4LCJleHAiOjE4MjE5MjgxNjQsIm9yaWdpbiI6Imh0dHBzOi8vamEudHJpcGV6Z28uY29tIn0.1ReATSfpeOTXdxzLM718_Wv83ghyeJX03RxyCPDbQgv8PBMz7CtvXWARtW4Ir6w0bs3gGxxAuPrZBNW74UAPog',
    'https://ko.tripezgo.com': 'eyJhbGciOiJFUzI1NiIsImtpZCI6IlRYN0tUNzROQVMiLCJ0eXAiOiJKV1QifQ.eyJpc3MiOiJVR0ZLS0pTNUc3IiwiaWF0IjoxNzk3MTgzMjY4LCJleHAiOjE4MjE5MjgxNjQsIm9yaWdpbiI6Imh0dHBzOi8va28udHJpcGV6Z28uY29tIn0.ptZ373U2M0iqnQ1E6BPxV_jLiC3LrZesaOdcN3JAQD_qavfd3KcldXNyoy8ty_g5xwkWKoE0IdzwJUVE3ywYIA',
    'https://zh-cn.tripezgo.com': 'eyJhbGciOiJFUzI1NiIsImtpZCI6IlRYN0tUNzROQVMiLCJ0eXAiOiJKV1QifQ.eyJpc3MiOiJVR0ZLS0pTNUc3IiwiaWF0IjoxNzk3MTgzMjY4LCJleHAiOjE4MjE5MjgxNjQsIm9yaWdpbiI6Imh0dHBzOi8vemgtY24udHJpcGV6Z28uY29tIn0.ApxxKsWiaotKwJk_lnbasBlt6WYdsNw8OUk7U6EFh9qo61RyJJqc18H4qwJxONeTbPOYnruFbOt3XOy4XMbk7w',
  },
};
