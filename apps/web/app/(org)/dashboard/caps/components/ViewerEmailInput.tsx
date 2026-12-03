"use client";

import { Input } from "@cap/ui";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { useState } from "react";
import { getStaffDirectory } from "@/actions/videos/staff-directory";

const MAX_SUGGESTIONS = 8;

export function ViewerEmailInput({
	value,
	onChange,
	disabled,
	enabled,
}: {
	value: string;
	onChange: (email: string) => void;
	disabled?: boolean;
	enabled: boolean;
}) {
	const [open, setOpen] = useState(false);
	const [active, setActive] = useState(0);
	const staff = useQuery({
		queryKey: ["staff-directory"],
		queryFn: () => getStaffDirectory(),
		enabled,
		staleTime: 5 * 60 * 1000,
	});

	const query = value.trim().toLowerCase();
	const suggestions =
		open && query
			? (staff.data ?? [])
					.filter(
						(person) =>
							person.email !== query &&
							(person.email.includes(query) ||
								person.name.toLowerCase().includes(query)),
					)
					.slice(0, MAX_SUGGESTIONS)
			: [];

	const select = (email: string) => {
		onChange(email);
		setOpen(false);
	};

	return (
		<div className="relative flex-1 min-w-0">
			<Input
				type="email"
				placeholder="viewer@example.com"
				value={value}
				disabled={disabled}
				role="combobox"
				aria-expanded={suggestions.length > 0}
				aria-autocomplete="list"
				onChange={(event) => {
					onChange(event.target.value);
					setOpen(true);
					setActive(0);
				}}
				onFocus={() => setOpen(true)}
				onBlur={() => setOpen(false)}
				onKeyDown={(event) => {
					if (suggestions.length === 0) return;
					if (event.key === "ArrowDown" || event.key === "ArrowUp") {
						event.preventDefault();
						const step = event.key === "ArrowDown" ? 1 : -1;
						setActive(
							(active + step + suggestions.length) % suggestions.length,
						);
					} else if (event.key === "Enter") {
						event.preventDefault();
						const person =
							suggestions[Math.min(active, suggestions.length - 1)];
						if (person) select(person.email);
					} else if (event.key === "Escape") {
						event.stopPropagation();
						setOpen(false);
					}
				}}
			/>
			{suggestions.length > 0 && (
				<div
					role="listbox"
					className="overflow-y-auto absolute inset-x-0 top-full z-50 p-1 mt-1 max-h-60 rounded-lg border shadow-lg bg-gray-1 border-gray-4"
				>
					{suggestions.map((person, index) => (
						<div
							key={person.email}
							role="option"
							aria-selected={index === active}
							tabIndex={-1}
							className={clsx(
								"flex flex-col px-2 py-1.5 rounded-md cursor-pointer",
								index === active && "bg-gray-3",
							)}
							onMouseEnter={() => setActive(index)}
							onMouseDown={(event) => {
								event.preventDefault();
								select(person.email);
							}}
						>
							<span className="text-sm text-gray-12">{person.name}</span>
							<span className="text-xs text-gray-10">{person.email}</span>
						</div>
					))}
				</div>
			)}
		</div>
	);
}
