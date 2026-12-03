import { Switch } from "@cap/ui";
import { Users } from "lucide-react";

export function OpenToAllToggle({
	checked,
	disabled,
	onCheckedChange,
}: {
	checked: boolean;
	disabled?: boolean;
	onCheckedChange: (checked: boolean) => void;
}) {
	return (
		<div className="flex justify-between items-center p-3 mb-4 rounded-lg border bg-gray-1 border-gray-4">
			<div className="flex gap-3 items-center">
				<div className="flex justify-center items-center w-8 h-8 rounded-full bg-gray-3">
					<Users className="w-4 h-4 text-gray-11" />
				</div>
				<div>
					<p className="text-sm font-medium text-gray-12">
						Open to everyone without sign-in
					</p>
					<p className="text-xs text-gray-10">
						Guests enter their name, employees sign in with SSO
					</p>
				</div>
			</div>
			<Switch
				checked={checked}
				disabled={disabled}
				onCheckedChange={onCheckedChange}
			/>
		</div>
	);
}
