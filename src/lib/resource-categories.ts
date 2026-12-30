export const resourceCategories = [
  '자소서',
  '포트폴리오',
  '어학',
  '자격증',
  '면접',
  '기업 분석',
  '기타',
] as const;

type ResourceCategory = (typeof resourceCategories)[number];

const legacyCategories = new Map<string, ResourceCategory>([
  ['영어', '어학'],
  ['aws saa', '자격증'],
  ['cka', '자격증'],
]);

// Existing records keep their original metadata and fit the fixed list at display time.
export function resourceCategory(value: string | undefined): ResourceCategory {
  const name = value?.trim() ?? '';
  return resourceCategories.find(category => category === name)
    ?? legacyCategories.get(name.toLowerCase())
    ?? '기타';
}
