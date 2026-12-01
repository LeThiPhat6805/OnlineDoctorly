export default function ComingSoon({ title }: { title: string }) {
  return (
    <div>
      <h1 className="text-2xl font-bold text-[#064e3b]">{title}</h1>
      <p className="mt-2 text-sm text-gray-500">Chức năng này đang được xây dựng.</p>
    </div>
  )
}