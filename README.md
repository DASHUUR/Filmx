# Filmx — React Native + TypeScript

Энэ бол Expo дээр ажиллах жижиг кино аппын эхлэл төсөл.

## Агуулга
- `App.tsx` — Filmx нүүр хуудас, хайлт, ангилал, киноны дэлгэрэнгүй, My List-д хадгалах
- `package.json` — шаардлагатай сангууд ба ажиллуулах команд
- `app.json` — Expo тохиргоо
- `tsconfig.json` — TypeScript тохиргоо

## Ажиллуулах

1. ZIP файлыг задлаад `Filmx` хавтсыг VS Code дээр нээнэ.
2. VS Code → Terminal → New Terminal.
3. Дараах командыг ажиллуул:

```bash
npm install
npx expo start
```

4. Утаснаасаа Expo Go апп нээгээд терминал дээр гарсан QR кодыг уншуул.
   - Android emulator ашиглах бол `npm run android`
   - Web дээр турших бол `npm run web`

## GitHub руу push хийх

Repository-тойгоо анх удаа холбож байгаа бол:

```bash
git init
git branch -M main
git remote add origin https://github.com/DASHUUR/Filmx.git
git add .
git commit -m "Add Filmx starter app"
git push -u origin main
```

Хэрэв `origin already exists` гэвэл:

```bash
git remote set-url origin https://github.com/DASHUUR/Filmx.git
git push -u origin main
```

## Тэмдэглэл
- Киноны постерууд интернетээс ачаалагдана. Зураг харагдахын тулд интернет хэрэгтэй.
- Энэ нь сургалтын зориулалттай demo. Бодит кино тоглуулах backend, хэрэглэгчийн нэвтрэлт одоогоор ороогүй.
