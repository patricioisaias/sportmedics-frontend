import { Card } from '../ui/Card';

export function ModulePlaceholder({ title, description }: { title: string; description: string }) {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900">{title}</h1>
      <Card className="p-6">
        <p className="text-sm text-slate-600">{description}</p>
      </Card>
    </div>
  );
}
