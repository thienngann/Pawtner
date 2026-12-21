import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import ts from 'typescript'
import { englishUiText } from '../src/features/settings/englishUiText.ts'
import { translateUiText } from '../src/features/settings/languageCatalog.ts'

test('User interface labels switch between English and Vietnamese', () => {
  for (const [source, expected] of [
    ['Trang chủ', 'Home'], ['Chỉnh sửa hồ sơ', 'Edit profile'], ['Lịch hẹn', 'Appointments'],
    ['Hồ sơ thú cưng', 'Pet profiles'], ['Đang tải thông báo…', 'Loading notifications…'],
    ['Không tìm thấy tài nguyên.', 'Resource not found.'], ['Tiêm chủng', 'Vaccination'],
  ]) {
    assert.equal(translateUiText('en', source), expected)
    assert.equal(translateUiText('vi', source), source)
  }
  assert.equal(translateUiText('vi', 'English'), 'Tiếng Anh')
  assert.equal(translateUiText('en', 'Tiếng Anh'), 'English')
})

test('system notification templates preserve names and reasons in their original form', () => {
  assert.equal(translateUiText('en', 'Nguyễn Minh Anh đã thích bài viết của bạn.'), 'Nguyễn Minh Anh liked your post.')
  assert.equal(translateUiText('en', 'Đã đặt lịch #123 cho Bé Miu tại PawCare lúc 10:30.'), 'Booked appointment #123 for Bé Miu at PawCare at 10:30.')
  assert.equal(translateUiText('en', 'Lịch #123 cho Bé Miu đã bị cửa hàng hủy (CONFIRMED → CANCELLED_BY_SHOP). Lý do: Bé không khỏe.'), 'The shop cancelled appointment #123 for Bé Miu. Reason: Bé không khỏe.')
  assert.equal(translateUiText('en', 'Đang chờ xác minh: email@example.test. Email đăng nhập hiện tại: old@example.test'), 'Awaiting verification: email@example.test. Current sign-in email: old@example.test')
  assert.equal(translateUiText('en', 'toString'), 'toString')
})

test('every explicit User UI translation key exists in the English dictionary', () => {
  const src = fileURLToPath(new URL('../src/', import.meta.url))
  const folders = ['desktop/user', 'mobile/user', 'mobile/shared', 'shared', 'features']
  const missing = []
  function walk(folder) {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const file = path.join(folder, entry.name)
      if (entry.isDirectory()) walk(file)
      else if (entry.name.endsWith('.tsx')) {
        const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
        function visit(node) {
          if (ts.isCallExpression(node) && node.expression.getText(ast) === 'uiText' && node.arguments.length) {
            const arg = node.arguments[0]
            const key = ts.isStringLiteral(arg) ? arg.text.trim() : ts.isTemplateExpression(arg)
              ? (arg.head.text + arg.templateSpans.map((span, index) => `{${index}}${span.literal.text}`).join('')).trim() : undefined
            if (key && /[^\p{ASCII}]/u.test(key) && !Object.hasOwn(englishUiText, key)) {
              missing.push(`${path.relative(src, file)}: ${key}`)
            }
          }
          ts.forEachChild(node, visit)
        }
        visit(ast)
      }
    }
  }
  for (const folder of folders) walk(path.join(src, folder))
  assert.deepEqual(missing, [])
})
