# 自炊ごはん記録アプリ

毎日の自炊を写真で記録し、栄養バランスをチェックできるアプリ(Expo / React Native)。

> **注意: Expo SDKは54に固定しています。** App Store版のExpo Go(v54.0.2)がSDK 54までしか
> 対応していないため、`npm install expo@latest` などでSDKを上げるとiPhoneのExpo Goで
> 開けなくなります(「requires a newer version of Expo Go」エラー)。

## 機能

- **記録タブ** — 朝食・昼食・夕食・間食ごとに写真を撮影(またはライブラリから選択)して記録
  - 写真から具材・栄養素を自動判定(現在はデモ判定。下記参照)
  - 判定結果は手動で訂正可能(人前の増減 0.5刻み・食品の追加/削除)
- **在庫タブ** — 家の食材の賞味期限管理(旧・食材管理アプリを統合)
  - 食品名・賞味期限・個数・ジャンル(複数可)・メモ・写真を登録
  - 期限バッジ(期限切れ/今日まで/まもなく=21日以内/余裕あり)、賞味期限順ソート、検索、ジャンルフィルタ
  - 「✅ 1個食べた」で在庫を減らし、食べ終わり履歴(月別)に記録
- **履歴タブ** — 月間カレンダーに記録状況(朝・昼・夕・間食のドットと合計kcal)を表示。日付タップでその日の記録へ
  - 在庫食材の賞味期限も⏰マークで表示され、その月に期限が来る在庫の一覧つき
- **栄養タブ** — その日 or 過去7日平均の栄養素11種の充足率を表示し、不足/過剰を指摘
- **献立タブ** — 指定した日について、直近7日の不足栄養素を補う1日分の献立を提案
  - **在庫連携**: 賞味期限が21日以内の在庫食材を使える献立を優先して選ぶ
  - **マイ献立**: オリジナル献立を登録でき、条件に合えば提案で優先採用される
- **設定タブ** — 性別・年齢・身体活動レベルから1日の栄養目標値を自動計算(食事摂取基準ベース)
  - **AI連携**: Gemini APIキー(無料)を設定すると、写真判定と献立提案が本物のAIになる
    - キーはiOSではKeychain(暗号化領域)に保存され、保存後は画面に再表示されない(末尾4桁のみ)
  - **写真の自動整理**: 保存期間(30日/90日/180日/1年/しない)を選ぶと、期間を過ぎた記録の写真だけをアプリ起動時に自動削除(栄養データは残る)
  - **データの引継ぎ**: 全データ(+任意で写真)を1つのバックアップファイルにエクスポートし、別の端末でインポートできる(AirDrop・「ファイル」アプリ経由。サーバー不使用。APIキーは対象外)
- **オリジナル食品** — 食品ピッカーから自分の料理・市販品を登録できる
  - 具材と量(人前)を選ぶと栄養素を自動計算。手動入力・微調整も可能

## データの保存場所

すべて端末ローカルに保存されます(サーバー送信なし)。

- 記録データ: AsyncStorage
- 写真: アプリの Documents フォルダ(`meal-photos/`)

iPhoneでは「設定 > 一般 > iPhoneストレージ」のこのアプリの使用容量として表示されます。

## PWA(Webアプリ)として使う

GitHub Pagesにデプロイすると、iPhoneのSafariからPWAとして使えます(PC不要)。

1. GitHubにプッシュ後、リポジトリの **Settings → Pages → Source を「GitHub Actions」** に変更(初回のみ)
2. 以降 `main` にプッシュするたびに自動でビルド&デプロイされる(`.github/workflows/deploy.yml`)
3. iPhoneのSafariで `https://<ユーザー名>.github.io/meal-log-app/` を開く
4. 共有ボタン → **「ホーム画面に追加」** でアプリとしてインストール(オフラインでも起動可)

ローカルでWeb版をビルドする場合は `npm run build:web`(`dist/` に出力)。

※ リポジトリ名を `meal-log-app` 以外にする場合は、`app.json` の `experiments.baseUrl` を合わせて変更すること。
※ PWA版のデータはブラウザ(Safari)内に保存され、Expo Go版とは別データになります。
※ PWA版の写真は縮小してブラウザ内に保存されるため、容量に上限(目安5MB前後)があります。

## iPhoneで動かす方法(Expo Go)

1. このフォルダで開発サーバーを起動:
   ```
   npx expo start
   ```
2. iPhoneに App Store から **Expo Go** をインストール
3. PCとiPhoneを同じWi-Fiにつなぎ、ターミナルに表示されるQRコードをiPhoneのカメラで読み取る

※ 本格的に配布する場合は EAS Build(クラウドビルド)でスタンドアロンアプリにできます。

## AI判定を本物にする(Gemini API・無料)

1. Googleアカウントで https://aistudio.google.com/ にアクセス
2. 「Get API key」→「APIキーを作成」で無料のAPIキーを発行(クレジットカード不要)
3. アプリの「設定」タブの「AI連携」にキーを貼り付けて保存

キーを設定すると `src/logic/gemini.ts` の `GeminiAnalyzer`(写真→具材・栄養素判定)と
`GeminiMealPlanner`(献立提案)が使われます。キー未設定・通信失敗・無料枠超過時は
自動でモック実装(`MockAnalyzer` / `MockMealPlanner`)にフォールバックします。

無料枠の目安(Gemini 2.5 Flash): 1日あたり数百リクエスト程度。個人の食事記録用途なら十分です。

## 構成

```
App.tsx                       ルート(タブナビゲーション)
src/
  types.ts                    型定義(食事・栄養素)
  theme.ts                    配色
  data/foodDatabase.ts        食品栄養データベース(1人前あたり概算)
  data/nutrientTargets.ts     プロフィール別の摂取目標計算と充足度評価
  logic/analyzer.ts           写真判定(モック / Claude API差し替えポイント)
  logic/nutrition.ts          栄養集計・日付ユーティリティ
  logic/mealPlan.ts           献立提案(モック / Claude API差し替えポイント)
  logic/gemini.ts             Gemini API連携(写真判定・献立提案・フォールバック)
  pantry/core.ts              在庫食材の型・ジャンル・期限ステータス
  storage/store.ts            AsyncStorage・写真ファイル保存
  storage/RecordsContext.tsx  記録データのReactコンテキスト
  storage/SettingsContext.tsx プロフィール・APIキー設定のReactコンテキスト
  storage/PantryContext.tsx   在庫・食べ終わり履歴のReactコンテキスト
  storage/RecipesContext.tsx  マイ献立のReactコンテキスト
  components/                 UI部品(食事カード・食品ピッカー・在庫カード・追加フォームなど)
  screens/                    6画面(記録・在庫・履歴カレンダー・栄養・献立・設定)
```

## 注意

- このフォルダはOneDrive配下にあります。`node_modules`(数万ファイル)はOneDrive同期対象になると重いので、同期が遅い場合はOneDrive設定でこのフォルダを同期対象外にするか、プロジェクトを `C:\dev` などOneDrive外へ移動してください。
